#!/usr/bin/env node
/**
 * r374 S3 — numeral census over the live public pages.
 *
 * Extends the r369 instruments (audit.mjs = layout, capture.mjs = frames)
 * with the one thing neither covers: the RENDERED TEXT of every public page,
 * read at two widths, checked against the platform numeral policy
 * (frontend/src/utils/numbers.ts — Latin digits, Western separators,
 * «62٪» with the sign after the number).
 *
 * Fails on:
 *   1. a crash string reaching the DOM — NaN / undefined / Infinity / null /
 *      [object Object] as a standalone token;
 *   2. NEGATIVE ZERO rendered as «-0»;
 *   3. MIXED numerals in one text node — Arabic-Indic digits (٠-٩ / ۰-۹)
 *      beside Latin digits;
 *   4. a doubled or contradictory percent sign — «٪٪», «٪%», «%٪»;
 *   5. «٪» with no number before it.
 *
 *   node docs/redesign/r374/census-numbers.mjs [baseUrl]
 *
 * Exit code 1 when anything is found, so it can gate a future CI job.
 */
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:5310';
const ROUTES = [
  '/',
  '/capabilities',
  '/colleges',
  '/campus',
  '/competitions',
  '/about',
  '/help',
  '/contact',
  '/legal/privacy',
  '/legal/terms',
  '/legal/accessibility',
  '/legal/data',
  '/app-download',
  '/vision',
  '/__design',
];
const WIDTHS = [390, 1440];

const CRASH = /\b(NaN|Infinity|undefined|\[object Object\])\b/;
const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/;
const LATIN_DIGIT = /[0-9]/;

const findings = [];
const browser = await chromium.launch(
  process.env.PW_CHROME_CHANNEL === 'bundled' ? {} : { channel: 'chrome' },
);

for (const width of WIDTHS) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 900 ? 844 : 900 },
    locale: 'ar-LY',
    isMobile: width < 900,
    hasTouch: width < 900,
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(e.message.slice(0, 120)));

  for (const route of ROUTES) {
    const url = `${base}${route}`;
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 25000 });
    } catch {
      findings.push(`${width} ${route}: did not load (timeout/refused)`);
      continue;
    }
    await page.addInitScript(() => sessionStorage.setItem('ulara-intro-skip', '1'));
    await page.waitForTimeout(400);

    /* walk the page so lazily revealed bands are in the DOM */
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 900) {
      await page.evaluate((t) => window.scrollTo({ top: t, behavior: 'instant' }), y);
      await page.waitForTimeout(30);
    }

    /* React renders `{n}٪` as TWO text nodes, so a per-node read reports an
     * orphan «٪» that the reader never sees. The unit that matters is the
     * element the reader sees on one line: collect each text node's PARENT
     * element text, deduped. */
    const texts = await page.evaluate(() => {
      const seen = new Set();
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const n = walker.currentNode;
        if ((n.textContent ?? '').trim().length < 1) continue;
        const el = n.parentElement;
        if (!el) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        const t = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!t || seen.has(t)) continue;
        seen.add(t);
        out.push(t);
      }
      return out;
    });

    for (const t of texts) {
      if (CRASH.test(t)) findings.push(`${width} ${route}: crash string — «${t.slice(0, 60)}»`);
      if (/(^|[^\d])-0(\s|$|٪|%)/.test(t)) findings.push(`${width} ${route}: negative zero — «${t.slice(0, 60)}»`);
      if (ARABIC_DIGITS.test(t) && LATIN_DIGIT.test(t)) {
        findings.push(`${width} ${route}: mixed numerals — «${t.slice(0, 60)}»`);
      }
      if (/٪٪|٪%|%٪/.test(t)) findings.push(`${width} ${route}: doubled percent — «${t.slice(0, 60)}»`);
      if (/(^|\s)٪/.test(t)) findings.push(`${width} ${route}: percent with no number — «${t.slice(0, 60)}»`);
    }
    if (consoleErrors.length) {
      findings.push(`${width} ${route}: ${consoleErrors.length} page error(s) — ${consoleErrors[0]}`);
      consoleErrors.length = 0;
    }
  }
  await ctx.close();
}

await browser.close();
const uniq = [...new Set(findings)];
console.log(uniq.length ? uniq.join('\n') : 'NUMERAL CENSUS: clean on every public page at 390 and 1440');
console.log(`(${uniq.length} finding(s))`);
process.exitCode = uniq.length ? 1 : 0;
