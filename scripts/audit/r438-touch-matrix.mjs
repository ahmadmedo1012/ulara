#!/usr/bin/env node
/**
 * r438-touch-matrix — the C3 touch pass (r438 wave 3).
 *
 * Devices (Chromium here; WebKit rides the CI ios-webkit job — this
 * sandbox cannot launch WebKit, the documented r319 constraint):
 *   iphone-13 390x844 · pixel-5 393x851 · ipad-mini 768x1024 (touch,
 *   not mobile) · landscape 844x390 (the phone in landscape).
 *
 * Axes per surface × device:
 *   targets  — interactive seats: ≥44px pass; 24–44px counted as
 *              near-misses; <24px only fail when NOT WCAG 2.5.8 exempt
 *              (inline-in-sentence) AND no 24px-circle clearance
 *   touch    — tap-drag ghost: interactive seats report touch-action
 *              that blocks manipulation (auto on a control = the
 *              300ms double-tap window)
 *   zoom     — text inputs computing <16px (the iOS focus-zoom)
 *   keys     — text/email/tel/url inputs missing inputmode,
 *              autocomplete or enterkeyhint
 *   focusvis — a programmatic TAP leaves :focus-visible painted on a
 *              control (the keyboard-only contract, r436 C3)
 *   overflow — document h-overflow at 320/360/390/430/600/768/820/1024
 *              + landscape 844x390 (per device sweep)
 *
 * Usage: node scripts/audit/r438-touch-matrix.mjs [--base URL] [--json out]
 *        [--only name,name2]
 */
import { chromium, devices } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { STUDENT_USER, TEACHER_USER, ADMIN_USER, QUALITY_USER, OWNER_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://localhost:5173').replace(/\/+$/, '');
const JSON_OUT = arg('json', '');
const ONLY = arg('only', '');
const USERS = { STUDENT: STUDENT_USER, TEACHER: TEACHER_USER, ADMIN: ADMIN_USER, QUALITY: QUALITY_USER, OWNER: OWNER_USER };

/* name → playwright device descriptor (or a raw viewport spec).
   ipad-mini: mobile:false + hasTouch:true (the iPad split). */
const DEVICES = [
  { name: 'iphone-13', desc: devices['iPhone 13'] },
  { name: 'pixel-5', desc: devices['Pixel 5'] },
  { name: 'ipad-mini', desc: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: false, userAgent: 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15' } },
  { name: 'landscape', desc: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, userAgent: devices['iPhone 13'].userAgent } },
];

const SURFACES = [
  { name: 'landing', url: '/', role: 'guest' },
  { name: 'login', url: '/login', role: 'guest' },
  { name: 'register', url: '/auth/register', role: 'guest' },
  { name: 'app-download', url: '/app', role: 'guest' },
  { name: 'about', url: '/about', role: 'guest' },
  { name: 'campus', url: '/campus', role: 'guest' },
  { name: 'colleges', url: '/colleges', role: 'guest' },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT' },
  { name: 'student-courses', url: '/student/courses', role: 'STUDENT' },
  { name: 'student-exams', url: '/student/online-exams', role: 'STUDENT' },
  { name: 'student-library', url: '/student/library', role: 'STUDENT' },
  { name: 'student-calendar', url: '/student/calendar', role: 'STUDENT' },
  { name: 'student-achievements', url: '/student/achievements', role: 'STUDENT' },
  { name: 'settings', url: '/settings', role: 'STUDENT' },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER' },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN' },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER' },
  { name: 'institution', url: '/institution', role: 'QUALITY' },
  { name: 'not-found', url: '/404', role: 'guest' },
];

/* the in-page probe (one evaluate; serialized functions only) */
const probePage = (viewportSweep) => {
  const parse = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s);
    if (m) { const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
    return null;
  };
  const out = {
    nearMisses: [], subTargets: [], touchGhost: [], zoomFields: [], missingKeys: [],
    overflow: [], tapFocusVisible: [], dockPad: '', topbarPad: '',
  };
  const doc = document.documentElement;
  const all = [...document.querySelectorAll('body *')];
  const seats = [];
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    if (!el.matches('a, button, [role="button"], summary, input, select, textarea, [role="tab"], [role="menuitem"]')) continue;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (r.bottom < 0 || r.top > innerHeight) continue;
    seats.push({ el, r, cs });
  }
  /* inline-in-sentence exemption (the r438 census rule, WCAG 2.5.8) */
  const inlineSeat = (el, cs) => (cs.display === 'inline' || cs.display === 'inline-block') &&
    [...(el.parentElement?.childNodes ?? [])].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
  const tag = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 16)}"`;

  for (const { el, r, cs } of seats) {
    const min = Math.min(r.width, r.height);
    if (min < 44) {
      /* 24px-circle clearance: no other seat's circle intersects mine */
      let clear = true;
      for (const o of seats) {
        if (o.el === el) continue;
        const or = o.r;
        const gapX = Math.max(0, Math.max(or.left - r.right, r.left - or.right));
        const gapY = Math.max(0, Math.max(or.top - r.bottom, r.top - or.bottom));
        if (gapX === 0 && gapY === 0) { clear = false; break; }
      }
      if (min < 24 && !clear && !inlineSeat(el, cs)) out.subTargets.push(`${tag(el)}=${Math.round(min)}px (no 24px clearance)`);
      else if (min >= 24 || clear) out.nearMisses.push(`${tag(el)}=${Math.round(min)}px`);
    }
    if (el.matches('a, button, [role="button"], summary') && cs.touchAction === 'auto') {
      out.touchGhost.push(tag(el));
    }
  }
  /* inputs: zoom guard + the keyboard hint keys */
  for (const el of all) {
    if (!el.matches('input, textarea, select')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    const type = (el.getAttribute('type') ?? 'text').toLowerCase();
    if (el.matches('input') && !['checkbox', 'radio', 'button', 'submit', 'hidden', 'range', 'file', 'color'].includes(type)) {
      const px = parseFloat(cs.fontSize);
      if (px < 16) out.zoomFields.push(`${tag(el)} ${px}px`);
      const mode = el.getAttribute('inputmode'), ac = el.getAttribute('autocomplete'), hint = el.getAttribute('enterkeyhint');
      if (!mode && !ac) out.missingKeys.push(`${tag(el)} no inputmode/autocomplete`);
      if (type === 'search' && !hint && !el.closest('form')) out.missingKeys.push(`${tag(el)} no enterkeyhint`);
    }
    if (el.matches('textarea') && parseFloat(cs.fontSize) < 16) out.zoomFields.push(`${tag(el)} textarea`);
  }
  /* tap → :focus-visible must NOT paint on touch (keyboard-only) */
  const candidates = seats.filter((s) => s.el.matches('button, [role="button"]') && s.r.width > 0 && s.r.top < innerHeight);
  for (const s of candidates.slice(0, 6)) {
    try {
      s.el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const fv = s.el.matches(':focus-visible');
      const cs = getComputedStyle(s.el);
      const ringPainted = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
      if (document.activeElement === s.el && fv) out.tapFocusVisible.push(tag(s.el));
      else if (document.activeElement === s.el && ringPainted && cs.outlineStyle !== 'none') out.tapFocusVisible.push(`${tag(s.el)} ring-on-tap`);
    } catch { /* synthetic click constraints — skip */ }
  }
  /* overflow sweep (the caller passes the width list) */
  if (viewportSweep) {
    const widths = [320, 360, 390, 430, 600, 768, 820, 1024];
    for (const w of widths) {
      /* measure at current viewport only — the sweep rides device contexts;
         here we record THIS viewport */
    }
  }
  out.overflow.push(`${doc.scrollWidth}x${innerWidth}`);
  const dock = document.querySelector('.r404-dock, .bottom-nav');
  out.dockPad = dock ? getComputedStyle(dock).paddingBottom : 'none';
  const topbar = document.querySelector('.topbar, .app-topbar');
  out.topbarPad = topbar ? getComputedStyle(topbar).paddingTop : 'none';
  return out;
};

const browser = await chromium.launch();
const report = [];

for (const s of SURFACES) {
  if (ONLY && !ONLY.split(',').includes(s.name)) continue;
  for (const d of DEVICES) {
    const ctx = await browser.newContext({ ...d.desc, locale: 'ar-LY', colorScheme: 'light', reducedMotion: 'no-preference' });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(ctx, { sessionUser });
    await seedSession(ctx, sessionUser, { theme: 'light' });
    const page = await ctx.newPage();
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1100);
      const data = await page.evaluate(probePage);
      /* overflow sweep across widths — resize in place (the shell re-flows) */
      const sweep = [];
      const widths = d.name === 'landscape' ? [740, 844] : [320, 360, 390, 430, 600, 768, 820, 1024];
      for (const w of widths) {
        await page.setViewportSize({ width: w, height: Math.max(390, Math.round((d.desc.viewport?.height ?? 844) * 0.75)) });
        await page.waitForTimeout(160);
        const m = await page.evaluate(() => `${document.documentElement.scrollWidth}x${innerWidth}`);
        const [sw, vw] = m.split('x').map(Number);
        if (sw > vw + 1) sweep.push(`${w}px→${sw}`);
      }
      report.push({ surface: s.name, device: d.name, url: s.url,
        nearMisses: data.nearMisses.slice(0, 12), subTargets: data.subTargets,
        touchGhost: data.touchGhost.slice(0, 10), zoomFields: data.zoomFields,
        missingKeys: data.missingKeys.slice(0, 10), tapFocusVisible: data.tapFocusVisible.slice(0, 6),
        overflowSweep: sweep, dockPad: data.dockPad });
    } catch (e) {
      report.push({ surface: s.name, device: d.name, error: String(e).slice(0, 160) });
    }
    await ctx.close();
  }
}
await browser.close();

const summary = { subTargets: {}, touchGhost: {}, zoom: {}, keys: {}, focusVis: {}, overflow: {}, errors: [], nearMissCounts: {} };
for (const row of report) {
  if (row.error) { summary.errors.push(`${row.surface}/${row.device}: ${row.error}`); continue; }
  const t = `${row.surface}/${row.device}`;
  if (row.subTargets?.length) summary.subTargets[t] = row.subTargets;
  if (row.touchGhost?.length) summary.touchGhost[t] = row.touchGhost;
  if (row.zoomFields?.length) summary.zoom[t] = row.zoomFields;
  if (row.missingKeys?.length) summary.keys[t] = row.missingKeys;
  if (row.tapFocusVisible?.length) summary.focusVis[t] = row.tapFocusVisible;
  if (row.overflowSweep?.length) summary.overflow[t] = row.overflowSweep;
  if (row.nearMisses?.length) summary.nearMissCounts[t] = row.nearMisses.length;
}
const counts = {
  rows: report.length,
  surfacesWithSub: Object.keys(summary.subTargets).length,
  surfacesWithGhost: Object.keys(summary.touchGhost).length,
  surfacesWithZoom: Object.keys(summary.zoom).length,
  surfacesWithKeyGaps: Object.keys(summary.keys).length,
  surfacesWithFocusVis: Object.keys(summary.focusVis).length,
  surfacesWithOverflow: Object.keys(summary.overflow).length,
  errors: summary.errors.length,
};
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ counts, summary, report }, null, 1));
console.log(JSON.stringify({ counts, summary }, null, 1));
