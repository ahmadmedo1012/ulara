/**
 * r415 — Lead-owned lab performance probe (DeepAI web-experience overhaul).
 *
 * Measures REAL Core Web Vitals lab proxies against the built SPA served by
 * `vite preview` (or any static server): LCP, CLS, long tasks, DOM/JS weight.
 * Usage:
 *   node tests/quality/shared/perf-measure.mjs <baseURL> [route ...]
 * Output: JSON to stdout; evidence JSONL appended next to this file.
 */
import { chromium } from 'playwright';
import { writeFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const base = process.argv[2] || 'http://localhost:5390';
const routes = process.argv.slice(3).length ? process.argv.slice(3) : ['/', '/auth', '/nope'];
const here = dirname(fileURLToPath(import.meta.url));
const evidencePath = join(here, 'evidence', 'perf-lab.jsonl');

const browser = await chromium.launch();
const results = [];

for (const route of routes) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  let jsBytes = 0;
  let reqCount = 0;
  page.on('response', async (res) => {
    reqCount++;
    const ct = res.headers()['content-type'] || '';
    if (ct.includes('javascript')) {
      try { jsBytes += (await res.body()).length; } catch { /* stream gone */ }
    }
  });

  await page.addInitScript(() => {
    window.__perf = { lcp: 0, cls: 0, longTasks: [] };
    new PerformanceObserver((l) => {
      const es = l.getEntries();
      if (es.length) window.__perf.lcp = es[es.length - 1].startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) window.__perf.longTasks.push(Math.round(e.duration));
    }).observe({ type: 'longtask', buffered: true });
  });

  const url = base + route;
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(1500); // settle async chunks + observers
    // INP proxy: measure the slowest interaction dispatch on the page's
    // primary control (first visible button/link). Lab proxy only.
    let inpProxy = null;
    const target = page.locator('a:visible, button:visible').first();
    if (await target.count()) {
      await page.evaluate(() => {
        window.__evts = [];
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) window.__evts.push(Math.round(e.duration));
        }).observe({ type: 'event', buffered: true });
      });
      try {
        await target.click({ timeout: 2000 });
        await page.waitForTimeout(600);
        inpProxy = await page.evaluate(() => window.__evts.length ? Math.max(...window.__evts) : 0);
      } catch { /* click may navigate or be intercepted — proxy stays null */ }
    }
    const perf = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      return {
        ttfb: nav ? Math.round(nav.responseStart) : null,
        domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
        load: nav ? Math.round(nav.loadEventEnd) : null,
        lcp: Math.round(window.__perf.lcp),
        cls: +window.__perf.cls.toFixed(4),
        longTasks: window.__perf.longTasks,
      };
    });
    results.push({ route, url, ...perf, inpProxyMs: inpProxy, jsBytesKB: Math.round(jsBytes / 1024), requests: reqCount, error: null });
  } catch (e) {
    results.push({ route, url, error: String(e).slice(0, 300) });
  }
  await context.close();
}

await browser.close();
try {
  appendFileSync(evidencePath, results.map((r) => JSON.stringify(r)).join('\n') + '\n');
} catch { /* evidence dir may not exist yet */ }
writeFileSync(join(here, 'evidence', 'perf-lab-latest.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
