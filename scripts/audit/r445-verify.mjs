#!/usr/bin/env node
/**
 * r445-verify — separates REAL visual defects from layout-probe box artifacts.
 *
 * layout-probe reports raw box intersections and overflow-hidden scroll
 * deltas; sticky bars over padded content and collapsed/ellipsized elements
 * are by design. This probe measures what the eye actually sees:
 *   1. INK — fixed/sticky visible bars intersecting TEXT-node rects inside
 *      main (covered glyphs, px²). Only >0 counts.
 *   2. CLIPS — classified: faq-collapsed / ellipsis / footer-seam (by design)
 *      vs REAL (content cut with no design reason).
 *   3. BOTTOM-NAV CLEARANCE at full scroll: bottom-most text vs nav top.
 *   4. LANDING header vs hero h1 at scroll 0.
 *   5. sticky-CTA visibility at scroll 0 (hidden = not a defect).
 * Report-only: exit 0. Writes .work/r445-verify.json.
 *
 * Usage: npx tsx scripts/audit/r445-verify.mjs [--base URL] [--only filter]
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);
const { STUDENT_USER, ADMIN_USER, QUALITY_USER, TEACHER_USER, OWNER_USER } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts')
);

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:4173').replace(/\/+$/, '');
const only = arg('only', '');
const THEME = arg('theme', 'light');
const OUT = arg('out', resolve(REPO, '.work/r445-verify.json'));

const USERS = { STUDENT: STUDENT_USER, ADMIN: ADMIN_USER, QUALITY: QUALITY_USER, TEACHER: TEACHER_USER, OWNER: OWNER_USER };

const SURFACES = [
  { name: 'landing', url: '/', role: 'guest' },
  { name: 'auth-login', url: '/auth', role: 'guest' },
  { name: 'auth-register', url: '/auth/register', role: 'guest' },
  { name: 'login-route', url: '/login', role: 'guest' },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT' },
  { name: 'student-courses', url: '/student/courses', role: 'STUDENT' },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER' },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN' },
  { name: 'quality-dashboard', url: '/quality/dashboard', role: 'QUALITY' },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER' },
  { name: 'institution', url: '/institution', role: 'OWNER' },
  { name: 'settings', url: '/settings', role: 'STUDENT' },
  { name: 'student-exams', url: '/student/exams', role: 'STUDENT' },
  { name: 'student-training', url: '/student/training', role: 'STUDENT' },
  { name: 'student-achievements', url: '/student/achievements', role: 'STUDENT' },
  { name: 'student-community', url: '/student/community', role: 'STUDENT' },
  { name: 'student-colleges', url: '/student/colleges', role: 'STUDENT' },
  { name: 'teacher-exams', url: '/teacher/exams', role: 'TEACHER' },
  { name: 'admin-students', url: '/admin/students', role: 'ADMIN' },
  { name: 'owner-institutions', url: '/owner/institutions', role: 'OWNER' },
  { name: 'forgot-password', url: '/auth/forgot-password', role: 'guest' },
  { name: 'error-403', url: '/403', role: 'guest' },
  { name: 'universities', url: '/universities', role: 'guest' },
  { name: 'maintenance', url: '/maintenance', role: 'guest' },
  { name: 'admin-analysis', url: '/admin/analysis', role: 'ADMIN' },
  { name: 'colleges-leaderboard', url: '/colleges/leaderboard', role: 'guest' },
  { name: 'register', url: '/register', role: 'guest' },
  { name: 'about', url: '/about', role: 'guest' },
  { name: 'features', url: '/features', role: 'guest' },
  { name: 'contact', url: '/contact', role: 'guest' },
  { name: 'help', url: '/help', role: 'guest' },
  { name: 'campus', url: '/campus', role: 'guest' },
  { name: 'legal-accessibility', url: '/legal/accessibility', role: 'guest' },
  { name: 'legal-cookies', url: '/legal/cookies', role: 'guest' },
  { name: 'legal-data', url: '/legal/data', role: 'guest' },
  { name: 'legal-privacy', url: '/legal/privacy', role: 'guest' },
  { name: 'legal-security', url: '/legal/security', role: 'guest' },
  { name: 'legal-terms', url: '/legal/terms', role: 'guest' },
  { name: 'not-found', url: '/r445-no-such-route', role: 'guest' },
];
const VIEWPORTS = [
  { tag: '390', width: 390, height: 844, mobile: true },
  { tag: '1440', width: 1440, height: 900, mobile: false },
];

const INK_MEASURE = () => {
  const describe = (el) => {
    const cls = el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + cls;
  };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.01;
  };
  const bars = [...document.querySelectorAll('*')].filter((el) => {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'sticky') return false;
    if (cs.pointerEvents === 'none') return false;
    if (!visible(el)) return false;
    if (el.matches('.mdk-splash') || el.hasAttribute('data-fullscreen-layer')) return false; // boot layer, by design
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.bottom < 0 || r.top > window.innerHeight) return false; // parked off-screen (skip-link idiom)
    return true;
  });
  const main = document.querySelector('main');
  if (!main) return { bars: [] };
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const texts = [];
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || !visible(el)) continue;
    if (el.classList.contains('sr-only') || el.classList.contains('visually-hidden')) continue;
    const range = document.createRange();
    range.selectNode(n);
    const r = range.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.bottom < 0 || r.top > window.innerHeight) continue; // outside the viewport band
    texts.push({ r, el });
  }
  const out = [];
  for (const bar of bars) {
    const br = bar.getBoundingClientRect();
    let inkArea = 0;
    const hits = [];
    for (const { r, el } of texts) {
      if (el === bar || bar.contains(el)) continue; // a bar over its OWN children is not a defect
      const ix = Math.max(0, Math.min(br.right, r.right) - Math.max(br.left, r.left));
      const iy = Math.max(0, Math.min(br.bottom, r.bottom) - Math.max(br.top, r.top));
      const a = ix * iy;
      if (a > 0) { inkArea += a; hits.push({ sel: describe(el), area: Math.round(a) }); }
    }
    if (inkArea > 0) out.push({ bar: describe(bar), inkArea: Math.round(inkArea), covered: hits.slice(0, 6) });
  }
  return { bars: out };
};

const CLIP_MEASURE = () => {
  const describe = (el) => {
    const cls = el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + cls;
  };
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    const hiddenX = cs.overflowX === 'hidden' || cs.overflow === 'hidden';
    const hiddenY = cs.overflowY === 'hidden' || cs.overflow === 'hidden';
    if (!hiddenX && !hiddenY) continue;
    if (el.scrollHeight <= el.clientHeight + 2 && el.scrollWidth <= el.clientWidth + 2) continue;
    if (el.classList.contains('sr-only') || el.classList.contains('visually-hidden')) continue;
    if (el.clientWidth <= 2 && el.clientHeight <= 2) continue; // 1×1 absolutely-parked hidden-header idiom
    let byDesign = null;
    if (el.closest(".w2-faq-item:not([data-open='true'])")) byDesign = 'faq-collapsed';
    else if (cs.textOverflow === 'ellipsis') byDesign = 'ellipsis';
    else if (el.matches('.r4-footer-giant') || el.closest('.r4-footer-giant')) byDesign = 'footer-seam';
    else if (el.closest('.w2-window-body')) byDesign = 'rail';
    else if (el.matches('.auth-roll') || el.closest('.auth-roll')) byDesign = 'roll-swap';
    out.push({ sel: describe(el), dx: el.scrollWidth - el.clientWidth, dy: el.scrollHeight - el.clientHeight, byDesign });
  }
  return out;
};

const CLEARANCE_MEASURE = () => {
  const nav = document.querySelector('nav.bottom-nav');
  if (!nav) return null;
  const nr = nav.getBoundingClientRect();
  const main = document.querySelector('main');
  let maxBottom = 0; let who = '';
  if (main) {
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (!t) continue;
      const el = n.parentElement;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const range = document.createRange();
      range.selectNode(n);
      const r = range.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight) continue; // only text inside the viewport band
      if (r.bottom > maxBottom) { maxBottom = r.bottom; who = el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0]; }
    }
  }
  const page = document.querySelector('.page');
  return {
    navTop: Math.round(nr.top), navH: Math.round(nr.height),
    textBottom: Math.round(maxBottom), who,
    pagePadBottom: page ? getComputedStyle(page).paddingBottom : null,
    scrollY: Math.round(window.scrollY), docH: document.body.scrollHeight,
    clears: nr.height === 0 ? true : maxBottom <= nr.top + 1, // no bottom-nav on this viewport = nothing to clear
  };
};

const browser = await chromium.launch();
const report = [];

for (const s of SURFACES) {
  if (only && !s.name.includes(only)) continue;
  for (const v of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: v.width, height: v.height },
      locale: 'ar-LY', colorScheme: 'light', hasTouch: v.mobile, isMobile: v.mobile,
    });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, { theme: THEME });
    const page = await context.newPage();
    await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200); // past the splash (min-visible 1050 ms + 240 ms exit)

    const row = { surface: s.name, width: v.tag };
    row.top = await page.evaluate(INK_MEASURE);
    row.clips = await page.evaluate(CLIP_MEASURE);

    // landing header vs hero h1 at scroll 0
    if (s.name === 'landing') {
      row.headerHero = await page.evaluate(() => {
        const h = document.querySelector('header.w2-header');
        const h1 = document.querySelector('#top h1, .w2-hero h1');
        if (!h || !h1) return null;
        const hr = h.getBoundingClientRect(); const r1 = h1.getBoundingClientRect();
        return { headerBottom: Math.round(hr.bottom), h1Top: Math.round(r1.top), clears: r1.top >= hr.bottom };
      });
      row.stickyCta = await page.evaluate(() => {
        const c = document.querySelector('.w2-sticky-cta');
        if (!c) return null;
        const cs = getComputedStyle(c);
        return { visibility: cs.visibility, opacity: cs.opacity, display: cs.display };
      });
    }

    // full scroll — the app scrolls the INNER .content container, not window
    await page.evaluate(async () => {
      const sc = document.querySelector('.content') ?? document.scrollingElement;
      if (!sc) return;
      const step = sc.clientHeight || window.innerHeight;
      for (let y = 0; y <= sc.scrollHeight; y += step) {
        sc.scrollTop = y;
        await new Promise((r) => setTimeout(r, 80));
      }
      sc.scrollTop = sc.scrollHeight;
    });
    await page.waitForTimeout(500);
    row.bottom = await page.evaluate(INK_MEASURE);
    row.clearance = await page.evaluate(CLEARANCE_MEASURE);
    report.push(row);
    await context.close();

    const realInk = [...(row.top.bars ?? []), ...(row.bottom.bars ?? [])].filter((b) => b.inkArea > 0);
    const realClips = row.clips.filter((c) => !c.byDesign);
    console.log(`${s.name}@${v.tag}: inkBars=${realInk.length} realClips=${realClips.length} ` +
      (row.clearance ? `navClears=${row.clearance.clears} (textBottom=${row.clearance.textBottom} navTop=${row.clearance.navTop} pad=${row.clearance.pagePadBottom})` : ''));
    for (const b of realInk.slice(0, 4)) console.log(`   INK ${b.bar} covers ${b.inkArea}px² — ${b.covered.map((c) => c.sel).join(', ')}`);
    for (const c of realClips.slice(0, 4)) console.log(`   REAL-CLIP ${c.sel} dx=${c.dx} dy=${c.dy}`);
  }
}

writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, report }, null, 2));
console.log(`→ ${OUT}`);
await browser.close();