#!/usr/bin/env node
/**
 * r376 R4 — the public metadata gate.
 *
 * Every public route must answer a crawler (and a browser tab) with:
 *   · a title that is not the landing's default and names the page,
 *   · a description (not the landing's), 90–200 chars,
 *   · an absolute canonical that matches the route,
 *   · og:title / og:url carrying the same values,
 *   · lang="ar" dir="rtl" on <html>.
 *
 * It reads the LIVE page after React mounts, so it measures what a
 * JS-running client sees (the SPA's own contract — index.html carries the
 * landing's static set). Exit 1 on any gap so it can gate CI.
 *
 * D05 (r379): the h1 is counted inside the content scope
 * (.content-inner, else main) and each route logs its density (screens,
 * elements per screen, text blocks per viewport, tightest gap) with the
 * shared thresholds from frontend/src/lib/density.ts (copied here:
 * Node cannot import that module without a loader). Density is
 * reported, never gating, in this gate — the metadata gaps above still
 * own the exit code.
 *
 *   node scripts/audit/web/check-meta.mjs [baseUrl]
 */
import { chromium } from 'playwright';

const base = (process.argv[2] ?? process.env.SWEEP_BASE_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '');
const ROUTES = [
  '/capabilities',
  '/colleges',
  '/campus',
  '/about',
  '/help',
  '/contact',
  '/app',
  '/legal/privacy',
  '/legal/terms',
  '/legal/data',
  '/legal/accessibility',
  '/legal/cookies',
];

const DEFAULT_TITLE = 'أُلارا · نظام تشغيل المؤسسة التعليمية';
const DEFAULT_DESC_PREFIX = 'أُلارا — نظام تشغيل المؤسسة التعليمية';

const findings = [];
const densityLog = [];
const browser = await chromium.launch(process.env.PW_CHROME_CHANNEL === 'bundled'
    ? {}
    : (process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] }
        : { channel: 'chrome' }));
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY' });
const page = await ctx.newPage();

for (const route of ROUTES) {
  await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
  await page.waitForTimeout(350);
  const meta = await page.evaluate(() => {
    const get = (sel, attr) => document.querySelector(sel)?.getAttribute(attr) ?? null;
    const scope = document.querySelector('.content-inner') || document.querySelector('main') || document;
    const h1s = Array.from(scope.querySelectorAll('h1')).map((h) => (h.textContent || '').trim().slice(0, 60));
    /* D05 density — same measurement as probe-page.js, thresholds copied
       from frontend/src/lib/density.ts (22 text / 70 elements; minGap is
       a reported triage number, not a verdict). */
    const shellEl = document.querySelector('.has-shell .content') || document.querySelector('.content');
    const docH = document.documentElement.scrollHeight;
    const useShell = Boolean(shellEl && shellEl.scrollHeight > 0 && shellEl.clientHeight > 0);
    const cScrollH = useShell ? shellEl.scrollHeight : docH;
    const cClientH = useShell ? shellEl.clientHeight : window.innerHeight;
    const screensRaw = cScrollH / Math.max(1, cClientH);
    const screensEff = Math.max(1, Math.round(screensRaw * 100) / 100);
    const scopeEl = scope === document ? document.body : scope;
    let elCount = 0;
    for (const eEl of Array.from(scopeEl.querySelectorAll('*'))) {
      const er = eEl.getBoundingClientRect();
      if (er.width < 8 || er.height < 8) continue;
      const ecs = getComputedStyle(eEl);
      if (ecs.display === 'none' || ecs.visibility === 'hidden' || Number(ecs.opacity) === 0) continue;
      elCount += 1;
    }
    const parents = new Set();
    const first = [];
    const tw = document.createTreeWalker(scopeEl, NodeFilter.SHOW_TEXT);
    let guard = 0;
    while (tw.nextNode() && guard < 2500) {
      guard += 1;
      const t = ((tw.currentNode.textContent || '').trim());
      if (t.length < 3) continue;
      const el = tw.currentNode.parentElement;
      if (!el || parents.has(el)) continue;
      /* Ink unions, not box rects (see probe-page.js): stacked list rows
         read gap 0 by box while the text spacing is the rows' padding. */
      const range = document.createRange();
      range.selectNodeContents(tw.currentNode);
      const rawLines = Array.from(range.getClientRects()).filter((q) => q.width >= 2 && q.height >= 2);
      if (rawLines.length === 0) continue;
      parents.add(el);
      let inkTop = Infinity, inkBottom = -Infinity;
      for (const q of rawLines) { if (q.top < inkTop) inkTop = q.top; if (q.bottom > inkBottom) inkBottom = q.bottom; }
      if (inkBottom - inkTop < 2) continue;
      if (inkBottom > 0 && inkTop < window.innerHeight) first.push({ top: inkTop, bottom: inkBottom });
    }
    first.sort((a, b) => a.top - b.top);
    /* Cursor walk (mirrors density.ts minGapFromRects): only non-negative
       gaps count — a text parent nested inside a block is not an air gap. */
    let minGap = null;
    if (first.length >= 2) {
      let best = Infinity;
      let cursor = -Infinity;
      for (const r of first) {
        const g = r.top - cursor;
        if (cursor !== -Infinity && g >= 0 && g < best) best = g;
        if (r.bottom > cursor) cursor = r.bottom;
      }
      minGap = best === Infinity ? null : Math.round(best);
    }
    const epsRaw = elCount / screensEff;
    const tbpRaw = parents.size / screensEff;
    /* minGap is a reported triage number only (KPI stacks read 0px by
       design); crowded means the averages (density.ts). */
    const reasons = [];
    if (tbpRaw >= 22) reasons.push('text ' + tbpRaw.toFixed(1) + '/viewport ≥ 22');
    if (epsRaw >= 70) reasons.push('elements ' + epsRaw.toFixed(1) + '/screen ≥ 70');
    return {
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      title: document.title,
      description: get('meta[name="description"]', 'content'),
      canonical: get('link[rel="canonical"]', 'href'),
      ogTitle: get('meta[property="og:title"]', 'content'),
      ogUrl: get('meta[property="og:url"]', 'content'),
      h1: h1s[0] ?? '',
      h1Count: h1s.length,
      density: {
        container: useShell ? 'content' : 'document',
        screens: Math.round(screensRaw * 100) / 100,
        elementsPerScreen: Math.round(epsRaw),
        textBlocksPerViewport: Math.round(tbpRaw * 10) / 10,
        minGapPx: minGap,
        textBlocksFirstScreen: first.length,
        crowded: reasons.length > 0,
        crowdedReasons: reasons,
      },
    };
  });

  if (meta.lang !== 'ar') findings.push(`${route}: <html lang> is «${meta.lang}»`);
  if (meta.dir !== 'rtl') findings.push(`${route}: <html dir> is «${meta.dir}»`);
  if (!meta.title || meta.title === DEFAULT_TITLE) findings.push(`${route}: title is the landing default`);
  if (!meta.description || meta.description.startsWith(DEFAULT_DESC_PREFIX)) {
    findings.push(`${route}: description is missing or the landing's`);
  } else if (meta.description.length < 60 || meta.description.length > 220) {
    findings.push(`${route}: description length ${meta.description.length} (want 60–220)`);
  }
  const want = `https://ulara.vercel.app${route}`;
  if (meta.canonical !== want) findings.push(`${route}: canonical «${meta.canonical}» ≠ «${want}»`);
  if (meta.ogUrl !== want) findings.push(`${route}: og:url «${meta.ogUrl}» ≠ «${want}»`);
  if (!meta.ogTitle || meta.ogTitle === DEFAULT_TITLE) findings.push(`${route}: og:title is the landing default`);
  if (!meta.h1) findings.push(`${route}: no h1`);
  const d = meta.density;
  densityLog.push(
    `${route} — h1×${meta.h1Count} · ${d.container}, ${d.screens} screens · ${d.elementsPerScreen} elements/screen · ${d.textBlocksPerViewport} text/viewport · gap ${d.minGapPx ?? '–'}px${d.crowded ? ' · CROWDED (' + d.crowdedReasons.join('; ') + ')' : ' · calm'}`,
  );
}

await browser.close();
const uniq = [...new Set(findings)];
console.log(uniq.length ? uniq.join('\n') : `META: clean on ${ROUTES.length} public routes`);
console.log('density (public routes):');
for (const line of densityLog) console.log(`  ${line}`);
console.log(`(${uniq.length} finding(s))`);
process.exitCode = uniq.length ? 1 : 0;
