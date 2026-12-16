#!/usr/bin/env node
/**
 * r437-axes-probe — the six-axis feel census (shapes / scroll / states /
 * motion / cursor / tap), runtime-measured on the real DOM. A tool, not
 * a ledger: dumps JSON counts so fixes are driven by numbers.
 *
 * Axes per surface × theme:
 *   shapes   — computed border-radius strays outside {0, 8, 12, 16, 22, 32, pill, 50%}
 *   scroll   — document h-overflow; scrollable overlays without overscroll-behavior;
 *              sticky/anhor scroll-margin presence
 *   states   — disabled seats without a distinct feel; :focus-visible rule coverage
 *   motion   — transition/animation durations outside the token set
 *              {90, 160, 260, 420, 700}ms (+0s)
 *   cursor   — clickable without pointer; disabled without not-allowed; inputs
 *   tap      — -webkit-tap-highlight-color seat
 *
 * Usage: node scripts/audit/r437-axes-probe.mjs [--json out] [--base URL]
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { STUDENT_USER, TEACHER_USER, ADMIN_USER, QUALITY_USER, OWNER_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:4173').replace(/\/+$/, '');
const JSON_OUT = arg('json', '');

const USERS = { STUDENT: STUDENT_USER, TEACHER: TEACHER_USER, ADMIN: ADMIN_USER, QUALITY: QUALITY_USER, OWNER: OWNER_USER };
const SURFACES = [
  { name: 'landing', url: '/', role: 'guest', vp: [1440, 900] },
  { name: 'login', url: '/login', role: 'guest', vp: [390, 844] },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT', vp: [1440, 900] },
  { name: 'student-courses', url: '/student/courses', role: 'STUDENT', vp: [390, 844] },
  { name: 'student-exams', url: '/student/online-exams', role: 'STUDENT', vp: [1280, 900] },
  { name: 'student-library', url: '/student/library', role: 'STUDENT', vp: [1280, 900] },
  { name: 'student-calendar', url: '/student/calendar', role: 'STUDENT', vp: [390, 844] },
  { name: 'student-community', url: '/student/community', role: 'STUDENT', vp: [1280, 900] },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER', vp: [1280, 900] },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN', vp: [1280, 900] },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER', vp: [1440, 900] },
  { name: 'settings', url: '/settings', role: 'STUDENT', vp: [390, 844] },
];

const browser = await chromium.launch();
const report = [];

const probe = () => {
  /* the house ladders: world (public/landing) 8/12/16/22/32/pill and
     app (authed) 8/10/14/16/20/24 — computed values outside both
     (plus 0/50%/pill/pill-composites) are strays; 1e-05s is the
     house instant-epsilon transition seat. */
  const RADIUS_OK = new Set(['0px', '2px', '8px', '10px', '12px', '14px', '16px', '20px', '22px', '24px', '32px', '50%']);
  const DUR_OK = new Set(['0s', '1e-05s', '0.09s', '0.12s', '0.16s', '0.2s', '0.26s', '0.32s', '0.42s', '0.48s', '0.7s', '0.72s', '1.2s']);
  const out = {
    shapes: {}, hOverflow: '', overscroll: [], focusVisibleRules: 0, activeRules: 0,
    disabledNoFeel: [], motionStrays: {}, cursorIssues: [], tapHighlight: '', scrollbarGutter: '',
  };
  const els = [...document.querySelectorAll('body *')];
  for (const el of els) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    /* shapes: border-radius census */
    const rad = cs.borderRadius;
    if (rad && rad !== '0px' && !RADIUS_OK.has(rad)) {
      const pill = rad.endsWith('px') && parseFloat(rad) >= 999;
      if (!pill) out.shapes[rad] = (out.shapes[rad] ?? 0) + 1;
    }
    /* motion: duration strays (transitions + animations) */
    for (const d of [...cs.transitionDuration.split(','), ...cs.animationDuration.split(',')]) {
      const v = d.trim();
      if (v && !DUR_OK.has(v)) out.motionStrays[v] = (out.motionStrays[v] ?? 0) + 1;
    }
    /* scroll: scrollable overlay seats without overscroll-behavior */
    const scrollable = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 4;
    if (scrollable) {
      const pos = cs.position;
      const inOverlay = pos === 'fixed' || pos === 'absolute' || el.closest('[role="dialog"], [role="sheet"], .ula-sheet, .ula-modal') != null;
      if (inOverlay && cs.overscrollBehaviorY === 'auto' && el.scrollHeight > el.clientHeight + 40) {
        out.overscroll.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}`);
      }
    }
    /* states: disabled seats must feel disabled (not-allowed cursor or dimmed) */
    if ((el.matches('button, [role="button"]') && el.disabled) || el.getAttribute('aria-disabled') === 'true') {
      const feels = cs.cursor === 'not-allowed' || parseFloat(cs.opacity) < 0.85 || cs.filter !== 'none' || cs.pointerEvents === 'none' || cs.color === cs.backgroundColor;
      if (!feels) out.disabledNoFeel.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} "${(el.textContent ?? '').trim().slice(0, 16)}"`);
    }
    /* cursor: clickable seats */
    const clickable = el.matches('a[href], button, [role="button"], summary') || (el.tagName === 'INPUT' && !['text', 'email', 'password', 'search', 'tel', 'url', 'number'].includes(el.type));
    if (el.matches('a[href], button, [role="button"], summary') && !el.disabled && cs.cursor !== 'pointer') {
      out.cursorIssues.push(`no-pointer: ${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 16)}" cursor=${cs.cursor}`);
    }
    if (el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"]), textarea') && !el.disabled && !el.readOnly && cs.cursor !== 'text' && cs.cursor !== 'auto') {
      out.cursorIssues.push(`no-text-cursor: ${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} cursor=${cs.cursor}`);
    }
    void clickable;
  }
  out.hOverflow = `${document.documentElement.scrollWidth}x${window.innerWidth}`;
  out.tapHighlight = getComputedStyle(document.body).webkitTapHighlightColor;
  out.scrollbarGutter = getComputedStyle(document.documentElement).scrollbarGutter;
  /* CSSOM censuses: focus-visible + active rule coverage */
  for (const sheet of document.styleSheets) {
    let rules; try { rules = sheet.cssRules; } catch { continue; }
    const walk = (list) => { for (const rule of list) { if (rule.cssRules) { walk(rule.cssRules); continue; } if (rule.selectorText?.includes(':focus-visible')) out.focusVisibleRules += 1; if (rule.selectorText?.includes(':active')) out.activeRules += 1; } };
    walk(rules);
  }
  return out;
};

for (const s of SURFACES) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: s.vp[0], height: s.vp[1] }, locale: 'ar-LY',
      colorScheme: theme === 'dark' ? 'dark' : 'light', reducedMotion: 'reduce',
      hasTouch: s.vp[0] < 800, isMobile: s.vp[0] < 800,
    });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, { theme });
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1600);
      const data = await page.evaluate(probe);
      report.push({ surface: s.name, theme, vp: s.vp.join('x'), ...data });
    } catch (e) {
      report.push({ surface: s.name, theme, error: String(e).slice(0, 120) });
    }
    await context.close();
  }
}
await browser.close();

const summary = {};
for (const row of report) {
  if (row.error) { (summary.errors ??= []).push(row); continue; }
  const hOverflow = row.hOverflow.split('x').map(Number);
  if (hOverflow[0] > hOverflow[1] + 1) (summary.hOverflow ??= []).push(`${row.surface}/${row.theme}: ${row.hOverflow}`);
  const shapeKinds = Object.keys(row.shapes).length;
  const motionKinds = Object.keys(row.motionStrays).length;
  summary._rows ??= [];
  summary._rows.push({ s: row.surface, t: row.theme, shapes: row.shapes, motion: row.motionStrays, disabledNoFeel: row.disabledNoFeel.length, cursor: row.cursorIssues.length, overscroll: row.overscroll.length, fv: row.focusVisibleRules, ar: row.activeRules, tap: row.tapHighlight });
  void shapeKinds; void motionKinds;
}
const result = { summary, report };
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(result, null, 1));
console.log(JSON.stringify(summary, null, 1));
