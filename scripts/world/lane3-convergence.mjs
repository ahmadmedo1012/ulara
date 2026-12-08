/** lane3-convergence.mjs — the P7 battery.
 *  P7.1 state audits (loading / error / empty on the stateful families)
 *  P7.2 a11y (axe-core, key routes × light/dark)
 *  P7.3 robustness (280px, 200% text, 3× text, long Arabic strings)
 *  P7.4 measurements (CLS / LCP per family)
 *  Evidence: docs/world/lane3/census/convergence-*.json (+ captures) */
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = resolve(ROOT, 'docs/world/lane3/census');
const AXE = readFileSync(resolve(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8');

const mod = await tsImport(new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;

const BASE = process.env.LANE3_BASE ?? 'http://localhost:5173';
const STUDENT = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const TEACHER = { id: 'usr_e2e_teacher', email: 'teacher@zu.edu.ly', firstName: 'ليلى', lastName: 'الفيتوري', role: 'TEACHER', avatarColor: '#8b5cf6', avatarInitials: 'لف', scopeFacultyId: null };

const report = { states: {}, a11y: {}, robust: {}, metrics: {} };
const browser = await chromium.launch();

async function makePage(user, { theme = 'light', viewport = { width: 1440, height: 900 }, stall = [], failPaths = [], emptyPaths = [] } = {}) {
  const ctx = await browser.newContext({ viewport, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
    try { Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => 8 }); } catch {}
  });
  await seedSession(ctx, user, { theme });
  await installMockApi(ctx, { sessionUser: user });
  /* LAST registered routes win: stall / fail / empty on demand */
  if (stall.length || failPaths.length || emptyPaths.length) {
    await ctx.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace(/^\/api(?:\/v1)?/, '');
      if (stall.some((p) => path.startsWith(p))) { await new Promise((r) => setTimeout(r, 8000)); return; }
      if (failPaths.some((p) => path.startsWith(p))) {
        await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'INTERNAL', message: 'خطأ من الخادم — أعطِ المحاولة مرة أخرى.' } }) });
        return;
      }
      if (emptyPaths.some((p) => path.startsWith(p))) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 } }) });
        return;
      }
      await route.fallback();
    });
  }
  const page = await ctx.newPage();
  return { ctx, page };
}

/* ── P7.1 state audits ─────────────────────────────────────────── */
const STATE_FAMILIES = [
  ['/student/online-exams', ['/exams'], ['/exams'], ['/exams']],
  ['/student/messages', ['/me/messages'], ['/me/messages'], ['/me/messages']],
  ['/student/courses', ['/enrollments'], ['/enrollments'], ['/enrollments']],
  ['/community', ['/announcements', '/community'], ['/announcements', '/community'], ['/announcements', '/community']],
  ['/achievements', ['/training'], ['/training'], ['/training']],
  ['/teacher/grades', ['/teacher'], ['/teacher'], ['/teacher']],
];
for (const [path, stall, failPaths, emptyPaths] of STATE_FAMILIES) {
  const key = path.replace(/\//g, '_').replace(/^_/, '');
  report.states[key] = {};
  for (const [mode, opts] of [
    ['loading', { stall }],
    ['error', { failPaths }],
    ['empty', { emptyPaths }],
  ]) {
    const { ctx, page } = await makePage(STUDENT, opts);
    try {
      await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(mode === "loading" ? 900 : 6000);
      /* overflow + visible-error checks */
      const audit = await page.evaluate(() => {
        const doc = document.documentElement;
        const horizOverflow = doc.scrollWidth - doc.clientWidth;
        const errors = [...document.querySelectorAll('[role="alert"], .form-feedback.fail, .error-state, .state-error')]
          .map((e) => (e.textContent || '').trim().slice(0, 60)).filter(Boolean);
        const skeletons = document.querySelectorAll('[class*="skel"], [aria-busy="true"]').length;
        const empties = [...document.querySelectorAll('[class*="empty"], [class*="Empty"]')].length;
        return { horizOverflow, errors: errors.slice(0, 3), skeletons, empties };
      });
      await page.screenshot({ path: resolve(OUT, `state-${key}-${mode}.png`) });
      report.states[key][mode] = audit;
    } catch (e) { report.states[key][mode] = { err: String(e).split('\n')[0] }; }
    await ctx.close();
  }
  console.log(`P7.1 ${key}: ${JSON.stringify(report.states[key])}`);
}

/* ── P7.2 a11y ─────────────────────────────────────────────────── */
const A11Y_ROUTES = [
  ['/student/dashboard', STUDENT], ['/student/courses', STUDENT], ['/student/online-exams', STUDENT],
  ['/student/messages', STUDENT], ['/community', STUDENT], ['/achievements', STUDENT],
  ['/teacher/dashboard', TEACHER], ['/teacher/grades', TEACHER], ['/teacher/exams', TEACHER],
];
for (const theme of ['light', 'dark']) {
  for (const [path, user] of A11Y_ROUTES) {
    const { ctx, page } = await makePage(user, { theme });
    try {
      await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
      await page.waitForTimeout(400);
      await page.addScriptTag({ content: AXE });
      const violations = await page.evaluate(async () => {
        const r = await window.axe.run(document, { resultTypes: ['violations'] });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: (v.nodes[0]?.target || []).join(' ').slice(0, 60) }));
      });
      /* small-target census: interactive elements < 40px in either axis */
      const smallTargets = await page.evaluate(() => {
        const els = [...document.querySelectorAll('button, a[href], input, select, [role="tab"], [role="switch"]')];
        const bad = [];
        for (const el of els) {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0) continue;
          if ((r.height > 0 && r.height < 40) || (r.width > 0 && r.width < 40)) {
            bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
        }
        return bad.slice(0, 8);
      });
      const key = `${path}_${theme}`;
      report.a11y[key] = { violations: violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'), allCount: violations.length, smallTargets };
      console.log(`P7.2 ${key}: serious/critical=${report.a11y[key].violations.length} (all ${violations.length}) small=${smallTargets.length}`);
    } catch (e) { report.a11y[`${path}_${theme}`] = { err: String(e).split('\n')[0] }; }
    await ctx.close();
  }
}

/* ── P7.3 robustness ───────────────────────────────────────────── */
const ROBUST_ROUTES = [['/student/dashboard', STUDENT], ['/student/courses', STUDENT], ['/student/online-exams', STUDENT], ['/community', STUDENT], ['/teacher/grades', TEACHER]];
/* 280px viewport */
for (const [path, user] of ROBUST_ROUTES) {
  const { ctx, page } = await makePage(user, { viewport: { width: 280, height: 900 } });
  try {
    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      const scroller = document.querySelector('.content') || doc;
      return { docScrollX: doc.scrollWidth - doc.clientWidth, contentScrollX: scroller.scrollWidth - scroller.clientWidth };
    });
    await page.screenshot({ path: resolve(OUT, `robust-280-${path.replace(/\//g, '_')}.png`) });
    report.robust[`280_${path}`] = overflow;
    console.log(`P7.3 280px ${path}: ${JSON.stringify(overflow)}`);
  } catch (e) { report.robust[`280_${path}`] = { err: String(e).split('\n')[0] }; }
  await ctx.close();
}
/* 200% text scale + long Arabic strings */
for (const [path, user] of ROBUST_ROUTES) {
  const { ctx, page } = await makePage(user, { viewport: { width: 768, height: 1000 } });
  try {
    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
    await page.waitForTimeout(300);
    const res = await page.evaluate(() => {
      /* 200%: double the root font-size (rem-based type doubles cleanly) */
      const html = document.documentElement;
      const prev = html.style.fontSize;
      html.style.fontSize = '200%';
      const doc = document.documentElement;
      const overflow200 = doc.scrollWidth - doc.clientWidth;
      html.style.fontSize = prev;
      /* 3× text: triple the first main heading + first three card titles */
      const h = document.querySelector('h1, h2');
      const targets = [h, ...document.querySelectorAll('.card, .list-row, [class*="kpi"], [class*="stat"]')].slice(0, 4).filter(Boolean);
      const longText = 'هذا نصٌّ عربيٌّ طويلٌ جدًّا لاختبار التفاف السطور في المساحات الضيقة: دراسةُ مقرّرِ «مقدمة في علوم الحاسوب» للفصل الدراسيّ خريف ٢٠٢٦ تُقيَّم عبر واجباتٍ ومحاضراتٍ واختباراتٍ دوريّةٍ متنوّعة';
      const clipped = [];
      for (const t of targets) {
        const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
        const first = walk.nextNode();
        if (!first) continue;
        const orig = first.textContent;
        first.textContent = longText;
        const r = t.getBoundingClientRect();
        const cs = getComputedStyle(t);
        const overflows = (cs.overflow === 'visible' || cs.overflowX === 'visible') &&
          (t.scrollWidth > t.clientWidth + 2 && r.width > 0 && cs.textOverflow !== 'ellipsis' && cs.whiteSpace === 'nowrap');
        if (overflows) clipped.push(t.className.toString().slice(0, 40) || t.tagName);
        first.textContent = orig;
      }
      /* headings tripled */
      if (h) {
        const orig = h.textContent;
        h.textContent = (orig || '') + longText + longText;
        const hOver = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        h.textContent = orig;
        return { overflow200, clipped3x: clipped, heading3xOverflow: hOver };
      }
      return { overflow200, clipped3x: clipped, heading3xOverflow: 0 };
    });
    report.robust[`text_${path}`] = res;
    console.log(`P7.3 text ${path}: ${JSON.stringify(res)}`);
  } catch (e) { report.robust[`text_${path}`] = { err: String(e).split('\n')[0] }; }
  await ctx.close();
}

/* ── P7.4 CLS / LCP ────────────────────────────────────────────── */
const METRIC_ROUTES = [['/student/dashboard', STUDENT], ['/student/courses', STUDENT], ['/student/online-exams', STUDENT], ['/community', STUDENT], ['/teacher/dashboard', TEACHER]];
for (const [path, user] of METRIC_ROUTES) {
  for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const { ctx, page } = await makePage(user, { viewport: vp });
    try {
      await page.goto(BASE + path, { waitUntil: 'load', timeout: 25000 });
      const metrics = await page.evaluate(() => new Promise((resolveP) => {
        let cls = 0; let lcp = 0;
        try {
          new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; })
            .observe({ type: 'layout-shift', buffered: true });
          new PerformanceObserver((l) => { const es = l.getEntries(); if (es.length) lcp = es[es.length - 1].startTime; })
            .observe({ type: 'largest-contentful-paint', buffered: true });
        } catch {}
        setTimeout(() => resolveP({ cls: +cls.toFixed(4), lcp: Math.round(lcp) }), 2500);
      }));
      const key = `${path}_${vp.width}`;
      report.metrics[key] = metrics;
      console.log(`P7.4 ${key}: ${JSON.stringify(metrics)}`);
    } catch (e) { report.metrics[`${path}_${vp.width}`] = { err: String(e).split('\n')[0] }; }
    await ctx.close();
  }
}

import { writeFileSync } from 'node:fs';
writeFileSync(resolve(OUT, 'convergence-report.json'), JSON.stringify(report, null, 2));
await browser.close();
console.log('DONE — evidence: census/convergence-report.json');
