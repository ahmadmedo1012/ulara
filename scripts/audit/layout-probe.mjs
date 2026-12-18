#!/usr/bin/env node
/**
 * layout-probe — the r445 layout-defect sweep (a tool, not a ledger).
 *
 * Per surface × width it measures, on the served app with the hermetic mock
 * transport: horizontal overflow (+ worst offender), clipped-but-hidden
 * elements, fixed/sticky bars covering non-descendant content, tap targets
 * under 44 px, and layout-shift (CLS) accumulated across load + full scroll.
 * Report-only: exit 0 always; prints the ranked defect list and writes
 * .work/layout-probe.json. Geometry is theme-independent, so light only.
 *
 * Usage: npx tsx scripts/audit/layout-probe.mjs [--base URL] [--only filter]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);
const { STUDENT_USER, TEACHER_USER, ADMIN_USER, QUALITY_USER, OWNER_USER } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts')
);

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:4173').replace(/\/+$/, '');
const only = arg('only', '');
const OUT = resolve(REPO, '.work/layout-probe.json');

const USERS = { STUDENT: STUDENT_USER, TEACHER: TEACHER_USER, ADMIN: ADMIN_USER, QUALITY: QUALITY_USER, OWNER: OWNER_USER };

const SURFACES = [
  { name: 'landing', url: '/', role: 'guest' },
  { name: 'login', url: '/login', role: 'guest' },
  { name: 'auth', url: '/auth', role: 'guest' },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT' },
  { name: 'student-courses', url: '/student/courses', role: 'STUDENT' },
  { name: 'student-library', url: '/student/library', role: 'STUDENT' },
  { name: 'student-exams', url: '/student/online-exams', role: 'STUDENT' },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER' },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN' },
  { name: 'quality-dashboard', url: '/quality/dashboard', role: 'QUALITY' },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER' },
  { name: 'owner-users', url: '/owner/users', role: 'OWNER' },
  { name: 'owner-activity', url: '/owner/activity', role: 'OWNER' },
  { name: 'settings', url: '/settings', role: 'STUDENT' },
  /* r445 — the routed system/error sheets (guest-visible) */
  { name: 'page-404', url: '/404', role: 'guest' },
  { name: 'page-500', url: '/500', role: 'guest' },
  { name: 'page-403', url: '/403', role: 'guest' },
  { name: 'maintenance', url: '/maintenance', role: 'guest' },
];

const WIDTHS = [
  { tag: '390', width: 390, height: 844, mobile: true },
  { tag: '1440', width: 1440, height: 900, mobile: false },
];

const MEASURE = () => {
  const doc = document.documentElement;
  const identify = (el) => {
    const cls = (el.className && typeof el.className === 'string' ? el.className.split(' ').slice(0, 2).join('.') : '');
    const txt = (el.textContent || '').trim().slice(0, 24);
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls ? '.' + cls : ''}${txt ? ` "${txt}"` : ''}`;
  };
  const out = { overflowX: 0, overflowOffenders: [], clipping: [], overlaps: [], smallTargets: 0 };
  const all = Array.from(document.querySelectorAll('body *'));

  // horizontal overflow + worst offender
  out.overflowX = doc.scrollWidth - doc.clientWidth;
  if (out.overflowX > 1) {
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.right > doc.clientWidth + 1 && r.width > 8) {
        out.overflowOffenders.push({ sel: identify(el), right: Math.round(r.right), limit: doc.clientWidth });
      }
    }
    out.overflowOffenders.sort((a, b) => b.right - a.right);
    out.overflowOffenders = out.overflowOffenders.slice(0, 6);
  }

  // clipped-but-hidden elements (content cut off by overflow:hidden).
  // By design, excluded: sr-only / visually-hidden spans, .auth-roll (the
  // hover text-roll mask — two stacked lines, second translated out of view),
  // and .w2-window-body (the phone snap-swipe panel rail: all screens mounted
  // horizontally, only the active one shown — dx is the rail, not clipping).
  const byDesignClip = (el) => {
    if (el.classList.contains('sr-only') || el.classList.contains('visually-hidden')) return true;
    if (el.closest('.auth-roll') || el.matches('.auth-roll')) return true;
    if (el.matches('.w2-window-body') || el.closest('.w2-window-body')) return true;
    return false;
  };
  for (const el of all) {
    const cs = getComputedStyle(el);
    const hiddenX = cs.overflowX === 'hidden' || cs.overflow === 'hidden';
    const hiddenY = cs.overflowY === 'hidden' || cs.overflow === 'hidden';
    if (!hiddenX && !hiddenY) continue;
    if (el.scrollHeight <= el.clientHeight + 2 && el.scrollWidth <= el.clientWidth + 2) continue;
    if (byDesignClip(el)) continue;
    out.clipping.push({
      sel: identify(el),
      dx: el.scrollWidth - el.clientWidth,
      dy: el.scrollHeight - el.clientHeight,
    });
  }
  out.clipping.sort((a, b) => Math.max(b.dx, b.dy) - Math.max(a.dx, a.dy));
  out.clipping = out.clipping.slice(0, 8);

  // fixed/sticky bars covering non-descendant content.
  // Excluded by design: decorative pointer-events:none layers (cursor-layer,
  // sheet-grain, scrim backdrops — they intentionally cover the viewport),
  // sticky bars INSIDE the covered element (a sticky header/pin is in-flow and
  // overlapping scrolled content underneath it is exactly what sticky does),
  // and sr-only / visually-hidden spans (1px clips are their design).
  const decorative = (el) => {
    const cs = getComputedStyle(el);
    if (cs.pointerEvents === 'none') return true;
    return el.hasAttribute('aria-hidden') && cs.position === 'fixed';
  };
  const bars = all.filter((el) => {
    const p = getComputedStyle(el).position;
    if (p !== 'fixed' && p !== 'sticky') return false;
    if (decorative(el)) return false;
    return true;
  });
  const mains = Array.from(document.querySelectorAll('main, main *'));
  for (const bar of bars) {
    const r = bar.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    for (const el of mains) {
      if (el === bar || bar.contains(el) || el.contains(bar)) continue;
      if (el.classList.contains('sr-only') || el.classList.contains('visually-hidden')) continue;
      const r2 = el.getBoundingClientRect();
      if (r2.width < 4 || r2.height < 4) continue;
      const ix = Math.max(0, Math.min(r.right, r2.right) - Math.max(r.left, r2.left));
      const iy = Math.max(0, Math.min(r.bottom, r2.bottom) - Math.max(r.top, r2.top));
      const area = ix * iy;
      if (area > 400) out.overlaps.push({ bar: identify(bar), covered: identify(el), area: Math.round(area) });
    }
  }
  out.overlaps.sort((a, b) => b.area - a.area);
  out.overlaps = out.overlaps.slice(0, 8);

  // tap targets under 44 px
  for (const el of document.querySelectorAll('a, button, [role="button"], input, select, textarea')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.width < 44 || r.height < 44) out.smallTargets++;
  }
  return out;
};

const browser = await chromium.launch();
const report = [];

for (const s of SURFACES) {
  if (only && !s.name.includes(only)) continue;
  for (const v of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width: v.width, height: v.height },
      locale: 'ar-LY',
      colorScheme: 'light',
      hasTouch: v.mobile,
      isMobile: v.mobile,
      deviceScaleFactor: v.mobile ? 2 : 1,
    });
    await context.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, { theme: 'light' });
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1400);
      const mid = await page.evaluate(MEASURE);
      // full scroll to trigger lazy content + more layout shifts
      await page.evaluate(async () => {
        const step = window.innerHeight;
        for (let y = 0; y <= document.body.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(600);
      const cls = await page.evaluate(() => window.__cls ?? 0);
      const row = { surface: s.name, width: v.tag, ...mid, cls: Number(cls.toFixed(4)) };
      report.push(row);
      const flags = [];
      if (row.overflowX > 1) flags.push(`OVERFLOW +${row.overflowX}px`);
      if (row.clipping.length) flags.push(`CLIP ×${row.clipping.length}`);
      if (row.overlaps.length) flags.push(`OVERLAP ×${row.overlaps.length}`);
      if (row.smallTargets) flags.push(`SMALL ×${row.smallTargets}`);
      if (row.cls > 0.05) flags.push(`CLS ${row.cls}`);
      console.log(`${s.name}@${v.tag}: ${flags.length ? flags.join(' · ') : 'clean'}`);
    } catch (e) {
      console.log(`${s.name}@${v.tag} FAIL ${String(e).slice(0, 100)}`);
      report.push({ surface: s.name, width: v.tag, error: String(e).slice(0, 160) });
    }
    await context.close();
  }
}

await browser.close();
mkdirSync(resolve(REPO, '.work'), { recursive: true });
writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, report }, null, 2));
const worst = report
  .filter((r) => !r.error)
  .sort((a, b) => (b.overflowX + b.clipping.length * 50 + b.overlaps.length * 50 + b.smallTargets + b.cls * 1000)
    - (a.overflowX + a.clipping.length * 50 + a.overlaps.length * 50 + a.smallTargets + a.cls * 1000));
console.log('worst-first:');
for (const r of worst.slice(0, 8)) {
  console.log(`  ${r.surface}@${r.width}: overflow=${r.overflowX} clip=${r.clipping.length} overlap=${r.overlaps.length} small=${r.smallTargets} cls=${r.cls}`);
}
console.log('→', OUT);
