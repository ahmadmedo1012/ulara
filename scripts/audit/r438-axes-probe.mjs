#!/usr/bin/env node
/**
 * r438-axes-probe — the six-axis feel census, EXTENDED (r438).
 *
 * Axes per surface × theme (the r437 set):
 *   shapes   — computed border-radius strays outside the house ladders
 *   scroll   — document h-overflow; overlay scrollers without overscroll-behavior
 *   states   — disabled seats without a distinct feel
 *   motion   — transition/animation durations outside the token set
 *   cursor   — clickable without pointer; inputs without text cursor
 *   tap      — doc-level tap-highlight seat
 * NEW (r438):
 *   contrast — every visible text leaf vs its effective composited ground:
 *              ≥4.5:1 normal text, ≥3:1 large text (≥24px, or ≥18.66px bold).
 *              Measured AFTER animations settle (the r438 settle gate —
 *              a mid-fade reveal must never be scored).
 *   hit      — interactive seats with a sub-24px hit box (the C3 floor;
 *              44px is the phone target, 24px is the hard floor)
 *
 * Usage: node scripts/audit/r438-axes-probe.mjs [--json out] [--base URL]
 *        [--only name,name2] [--settle 1|0]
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
const ONLY = arg('only', '');
const SETTLE = arg('settle', '1') === '1';

const USERS = { STUDENT: STUDENT_USER, TEACHER: TEACHER_USER, ADMIN: ADMIN_USER, QUALITY: QUALITY_USER, OWNER: OWNER_USER };

/* r438 surface set — the r437 12 + every unprobed surface the routes ship.
 * Each: name, path, role seed, and the most revealing viewport. */
const SURFACES = [
  { name: 'landing', url: '/', role: 'guest', vp: [1440, 900] },
  { name: 'login', url: '/login', role: 'guest', vp: [390, 844] },
  { name: 'register', url: '/auth/register', role: 'guest', vp: [390, 844] },
  { name: 'forgot', url: '/auth/forgot-password', role: 'guest', vp: [390, 844] },
  { name: 'app-download', url: '/app', role: 'guest', vp: [390, 844] },
  { name: 'about', url: '/about', role: 'guest', vp: [1440, 900] },
  { name: 'legal-privacy', url: '/legal/privacy', role: 'guest', vp: [768, 1024] },
  { name: 'campus', url: '/campus', role: 'guest', vp: [1440, 900] },
  { name: 'colleges', url: '/colleges', role: 'guest', vp: [1280, 900] },
  { name: 'colleges-leaderboard', url: '/colleges/leaderboard', role: 'guest', vp: [1280, 900] },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT', vp: [1440, 900] },
  { name: 'student-courses', url: '/student/courses', role: 'STUDENT', vp: [390, 844] },
  { name: 'student-exams', url: '/student/online-exams', role: 'STUDENT', vp: [1280, 900] },
  { name: 'student-library', url: '/student/library', role: 'STUDENT', vp: [1280, 900] },
  { name: 'student-calendar', url: '/student/calendar', role: 'STUDENT', vp: [390, 844] },
  { name: 'student-community', url: '/student/community', role: 'STUDENT', vp: [1280, 900] },
  { name: 'student-achievements', url: '/student/achievements', role: 'STUDENT', vp: [1280, 900] },
  { name: 'student-research', url: '/student/research', role: 'STUDENT', vp: [1280, 900] },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER', vp: [1280, 900] },
  { name: 'teacher-exams', url: '/teacher/exams', role: 'TEACHER', vp: [1280, 900] },
  { name: 'teacher-gradebook', url: '/teacher/gradebook', role: 'TEACHER', vp: [1280, 900] },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN', vp: [1280, 900] },
  { name: 'admin-analysis', url: '/admin/analysis', role: 'ADMIN', vp: [1280, 900] },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER', vp: [1440, 900] },
  { name: 'owner-content', url: '/owner/content', role: 'OWNER', vp: [768, 1024] },
  { name: 'institution', url: '/institution', role: 'QUALITY', vp: [1280, 900] },
  { name: 'settings', url: '/settings', role: 'STUDENT', vp: [390, 844] },
  { name: 'not-found', url: '/404', role: 'guest', vp: [390, 844] },
  { name: 'maintenance', url: '/maintenance', role: 'guest', vp: [390, 844] },
];

const browser = await chromium.launch();
const report = [];

/* the settled-state gate, standalone (page.evaluate context) */
const settleFn = async (limit) => {
  const hasText = (root) => {
    if (root.closest('[aria-hidden="true"]')) return false;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n = w.nextNode();
    while (n) { if ((n.textContent ?? '').trim()) return true; n = w.nextNode(); }
    return false;
  };
  const pending = () => [...document.getAnimations()].filter((a) => {
    const t = a.effect?.getComputedTiming();
    if (!t || t.iterations === Infinity) return false;
    if (a.playState === 'finished' || a.playState === 'idle') return false;
    const el = a.effect?.target;
    if (!(el instanceof Element) || el.closest('[aria-hidden="true"]')) return false;
    return hasText(el);
  });
  const t0 = performance.now();
  for (;;) {
    const list = pending();
    if (!list.length) {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (!pending().length) return;
      continue;
    }
    if (performance.now() - t0 > limit) return;
    await Promise.race([
      Promise.all(list.map((a) => a.finished.catch(() => undefined))),
      new Promise((r) => setTimeout(r, 150)),
    ]);
  }
};

const probe = () => {
  const RADIUS_OK = new Set(['0px', '2px', '4px', '8px', '10px', '12px', '14px', '16px', '20px', '22px', '24px', '32px', '50%']);
  /* the LIVE token set (r438 measured): world rungs 90/160/260/420/700,
     LIFE springs 570/375/600 + shared 520 + route 360, section-scoped
     rungs (--r4-t-tile 250ms etc.), the ambient band 9-26s (+1.6/2.4/3.6/6/22
     ambient ladder), skeleton/stat/card/brand/scene choreography, and the
     delay-slot seats (the r437 gate's documented exemption). Values outside
     this set + the delay slots are real strays. */
  const DUR_OK = new Set(['0s', '1e-05s', '0.001s', '0.09s', '0.12s', '0.14s', '0.16s', '0.2s', '0.25s', '0.26s', '0.3s', '0.32s', '0.36s', '0.375s', '0.42s', '0.48s', '0.5s', '0.52s', '0.57s', '0.6s', '0.7s', '0.72s', '1.2s', '1.6s', '2s', '2.4s', '3.4s', '3.6s', '6s', '9s', '14s', '16s', '22s', '26s', 'auto']);
  const out = {
    shapes: {}, hOverflow: '', overscroll: [], disabledNoFeel: [], motionStrays: {},
    cursorIssues: [], tapHighlight: '', scrollbarGutter: '', contrastMisses: [], subHit: [],
  };

  /* composited ground for an element: walk ancestors, alpha-composite
     each painted layer over the next, defaulting to the html ground */
  const parse = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s);
    if (m) { const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
    const c = /color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/.exec(s);
    if (c) return { r: parseFloat(c[1]) * 255, g: parseFloat(c[2]) * 255, b: parseFloat(c[3]) * 255, a: c[4] === undefined ? 1 : parseFloat(c[4]) };
    return null;
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const groundOf = (el) => {
    /* the travelling amber pill: an ACTIVE nav row's painted ground is a
       SIBLING absolute element (.sb-pill), not an ancestor — read it
       before the ancestor walk (the B1 helper's R412 leg). */
    const row = el.closest('.nav-item, .bottom-nav-item');
    if (row && (row.classList.contains('on') || row.getAttribute('aria-current') === 'page' || row.classList.contains('active'))) {
      const pill = document.querySelector('.sb-pill, .r404-dock-pill');
      if (pill) {
        const pcs = getComputedStyle(pill);
        const pr = pill.getBoundingClientRect();
        const rr = row.getBoundingClientRect();
        const covers = !(pr.right <= rr.left || pr.left >= rr.right || pr.bottom <= rr.top || pr.top >= rr.bottom);
        if (covers && parseFloat(pcs.opacity) >= 0.5) {
          const pbg = parse(pcs.backgroundColor);
          if (pbg && pbg.a >= 0.5) return pbg;
        }
      }
    }
    let fg = null;
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const bg = parse(cs.backgroundColor);
      /* gradient/painted bands (backgroundImage) carry the real ground
         when backgroundColor is transparent — use the first OPAQUE stop */
      let grad = null;
      if ((!bg || bg.a === 0) && cs.backgroundImage && cs.backgroundImage !== 'none') {
        const stops = [...cs.backgroundImage.matchAll(/(?:rgba?\(([^)]+)\)|color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\))/g)];
        for (const st of stops) {
          if (st[1]) {
            const p = st[1].split(',').map((x) => parseFloat(x));
            const a = p.length > 3 ? p[3] : 1;
            if (a >= 1) { grad = { r: p[0], g: p[1], b: p[2] }; break; }
          } else {
            const a = st[5] === undefined ? 1 : parseFloat(st[5]);
            if (a >= 1) { grad = { r: parseFloat(st[2]) * 255, g: parseFloat(st[3]) * 255, b: parseFloat(st[4]) * 255 }; break; }
          }
        }
      }
      if (bg && bg.a > 0) {
        fg = fg ? { r: bg.r * bg.a + fg.r * (1 - bg.a), g: bg.g * bg.a + fg.g * (1 - bg.a), b: bg.b * bg.a + fg.b * (1 - bg.a) } : bg;
        if (bg.a >= 1) break;
      } else if (grad) {
        fg = grad;
        break;
      }
      cur = cur.parentElement;
    }
    if (!fg || fg.a < 1) {
      const base = parse(getComputedStyle(document.documentElement).backgroundColor) ?? { r: 255, g: 255, b: 255 };
      fg = fg ? { r: base.r * base.a + fg.r * (1 - base.a), g: base.g * base.a + fg.g * (1 - base.a), b: base.b * base.a + fg.b * (1 - base.a) } : base;
    }
    return fg;
  };

  const els = [...document.querySelectorAll('body *')];
  const seen = new Set();
  for (const el of els) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const inAria = el.closest('[aria-hidden="true"]');
    const rad = cs.borderRadius;
    if (rad && rad !== '0px') {
      const comps = rad.split(/\s+/);
      const allOk = comps.every((c) => RADIUS_OK.has(c));
      const pill = comps.length === 1 && comps[0].endsWith('px') && parseFloat(comps[0]) >= 999;
      if (!allOk && !pill) out.shapes[rad] = (out.shapes[rad] ?? 0) + 1;
    }
    for (const d of [...cs.transitionDuration.split(','), ...cs.animationDuration.split(',')]) {
      const v = d.trim();
      if (v && !DUR_OK.has(v)) out.motionStrays[v] = (out.motionStrays[v] ?? 0) + 1;
    }
    const scrollable = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 4;
    if (scrollable) {
      const pos = cs.position;
      const inOverlay = pos === 'fixed' || pos === 'absolute' || el.closest('[role="dialog"], [role="sheet"], .ula-sheet, .ula-modal') != null;
      if (inOverlay && cs.overscrollBehaviorY === 'auto' && el.scrollHeight > el.clientHeight + 40) {
        out.overscroll.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}`);
      }
    }
    if ((el.matches('button, [role="button"]') && el.disabled) || el.getAttribute('aria-disabled') === 'true') {
      const feels = cs.cursor === 'not-allowed' || parseFloat(cs.opacity) < 0.85 || cs.filter !== 'none' || cs.pointerEvents === 'none' || cs.color === cs.backgroundColor;
      if (!feels) out.disabledNoFeel.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} "${(el.textContent ?? '').trim().slice(0, 16)}"`);
    }
    if (el.matches('a, button, [role="button"], summary') && !el.disabled && cs.cursor !== 'pointer') {
      out.cursorIssues.push(`no-pointer: ${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 16)}" cursor=${cs.cursor}`);
    }
    if (el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"]), textarea') && !el.disabled && !el.readOnly && cs.cursor !== 'text' && cs.cursor !== 'auto') {
      out.cursorIssues.push(`no-text-cursor: ${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} cursor=${cs.cursor}`);
    }
    /* hit floor: interactive seats under 24px effective box.
       WCAG 2.5.8 inline exception (r438 census): a target INLINE inside a
       sentence is exempt — r376 R1 measured that block padding on these
       legal prose links overlaps the next wrapped line's hit box at 320
       (the owner's /about finding 2). Exempt only when the target sits
       among sibling text in the same paragraph (inline register), not a
       standalone row the padding could safely grow. */
    if (!inAria && el.matches('a, button, [role="button"], input, select, textarea, summary, [role="tab"], [role="menuitem"]') && !el.disabled) {
      const box = Math.min(r.width, r.height);
      const disp = cs.display;
      const inlineRegister = (disp === 'inline' || disp === 'inline-block') &&
        [...(el.parentElement?.childNodes ?? [])].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
      if (box > 0 && box < 24 && !inlineRegister) out.subHit.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}=${Math.round(box)}px "${(el.textContent ?? '').trim().slice(0, 14)}"`);
    }
    /* contrast: own text leaves only (dedupe via element, not per-child) */
    if (!inAria && !seen.has(el)) {
      const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
      if (ownText) {
        const fg = parse(cs.color);
        if (fg && fg.a > 0) {
          const eff = { r: fg.r * fg.a + 0, g: fg.g * fg.a + 0, b: fg.b * fg.a + 0 }; // placeholder; recomposite below
          const g = groundOf(el);
          const solid = { r: eff.r + g.r * (1 - fg.a), g: eff.g + g.g * (1 - fg.a), b: eff.b + g.b * (1 - fg.a) };
          const cr = ratio(solid, g);
          const px = parseFloat(cs.fontSize);
          const bold = parseInt(cs.fontWeight) >= 700;
          const large = px >= 24 || (px >= 18.66 && bold);
          const floor = large ? 3 : 4.5;
          if (cr < floor) {
            const key = `${Math.round(cr * 100)}|${cs.color}|${Math.round(px)}`;
            if (!seen.has(key)) {
              seen.add(key);
              out.contrastMisses.push(`${cr.toFixed(2)}:1 (need ${floor}) fg=${cs.color} bg≈rgb(${Math.round(g.r)},${Math.round(g.g)},${Math.round(g.b)}) ${px}px "${(el.textContent ?? '').trim().slice(0, 24)}" · ${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}`);
            }
          }
        }
      }
    }
  }
  out.hOverflow = `${document.documentElement.scrollWidth}x${window.innerWidth}`;
  out.tapHighlight = getComputedStyle(document.body).webkitTapHighlightColor;
  out.scrollbarGutter = getComputedStyle(document.documentElement).scrollbarGutter;
  return out;
};

for (const s of SURFACES) {
  if (ONLY && !ONLY.split(',').includes(s.name)) continue;
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: s.vp[0], height: s.vp[1] }, locale: 'ar-LY',
      colorScheme: theme === 'dark' ? 'dark' : 'light', reducedMotion: 'no-preference',
      hasTouch: s.vp[0] < 800, isMobile: s.vp[0] < 800,
    });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, { theme });
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      if (SETTLE) await page.evaluate(settleFn, 10000);
      const data = await page.evaluate(probe);
      report.push({ surface: s.name, theme, vp: s.vp.join('x'), ...data });
    } catch (e) {
      report.push({ surface: s.name, theme, error: String(e).slice(0, 140) });
    }
    await context.close();
  }
}
await browser.close();

/* summary: aggregate across rows */
const summary = { misses: {}, subHit: {}, shapes: {}, motion: {}, overscroll: {}, cursor: {}, disabled: {}, hOverflow: [], errors: [] };
for (const row of report) {
  if (row.error) { summary.errors.push(`${row.surface}/${row.theme}: ${row.error}`); continue; }
  const tag = (k) => `${row.surface}/${row.theme}`;
  for (const m of row.contrastMisses ?? []) (summary.misses[tag()] ??= []).push(m);
  for (const m of row.subHit ?? []) (summary.subHit[tag()] ??= []).push(m);
  for (const [k, v] of Object.entries(row.shapes ?? {})) (summary.shapes[`${tag()} ${k}`] = v);
  for (const [k, v] of Object.entries(row.motionStrays ?? {})) if (k !== '0s' && k !== '1e-05s') (summary.motion[`${tag()} ${k}`] = v);
  for (const o of row.overscroll ?? []) (summary.overscroll[tag()] ??= []).push(o);
  for (const c of row.cursorIssues ?? []) (summary.cursor[tag()] ??= []).push(c);
  for (const d of row.disabledNoFeel ?? []) (summary.disabled[tag()] ??= []).push(d);
  const [w, v] = row.hOverflow.split('x').map(Number);
  if (w > v + 1) summary.hOverflow.push(`${tag()}: ${row.hOverflow}`);
}
const result = { counts: {
  surfaces: report.length, missSurfaces: Object.keys(summary.misses).length,
  subHitSurfaces: Object.keys(summary.subHit).length, errors: summary.errors.length,
}, summary, report };
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(result, null, 1));
console.log(JSON.stringify({ counts: result.counts,
  missSurfaces: Object.keys(summary.misses), subHitSurfaces: Object.keys(summary.subHit),
  hOverflow: summary.hOverflow, errors: summary.errors }, null, 1));
