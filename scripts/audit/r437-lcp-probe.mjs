#!/usr/bin/env node
/**
 * r437-lcp-probe — measure the REAL lab feel of the login cell (mobile).
 * Mobile viewport + Slow 4G + 4x CPU throttle; dumps every LCP candidate
 * with its element, plus FCP/CLS/longtasks/font arrivals. A tool, not a gate.
 *
 * Usage: node scripts/audit/r437-lcp-probe.mjs [base] [route]
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:4173';
const ROUTE = process.argv[3] ?? '/login';

const browser = await chromium.launch();
const INSECURE = process.argv.includes('--insecure');
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  locale: 'ar-LY',
  ...(INSECURE ? { ignoreHTTPSErrors: true } : {}),
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

await page.addInitScript(() => {
  window.__perf = { lcp: [], fcp: 0, cls: 0, longTasks: [], fontsReady: 0, t0: performance.now() };
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        const el = e.element;
        window.__perf.lcp.push({
          t: Math.round(e.startTime),
          size: Math.round(e.size),
          url: e.url || '',
          el: el ? `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 3).join('.') : ''}` : '(document)',
          text: el && el.textContent ? el.textContent.trim().slice(0, 40) : '',
        });
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!window.__perf.fcp) window.__perf.fcp = Math.round(e.startTime);
    }).observe({ type: 'paint', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) window.__perf.longTasks.push(Math.round(e.duration));
    }).observe({ type: 'longtask', buffered: true });
    document.fonts?.ready.then(() => { window.__perf.fontsReady = Math.round(performance.now()); });
  } catch { /* observer unavailable */ }
});

const resps = [];
page.on('response', async (res) => {
  const ct = res.headers()['content-type'] ?? '';
  const url = res.url();
  if (ct.includes('font') || url.endsWith('.woff2')) {
    resps.push({ url: url.split('/').pop(), ms: 0 });
  }
});

await page.goto(`${BASE}${ROUTE}`, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(9000);
const perf = await page.evaluate(() => window.__perf);
const fontTimings = await page.evaluate(() =>
  performance.getEntriesByType('resource')
    .filter((r) => r.name.endsWith('.woff2'))
    .map((r) => ({ font: r.name.split('/').pop(), start: Math.round(r.startTime), end: Math.round(r.responseEnd), size: r.transferSize }))
);
const out = { route: ROUTE, fcp: perf.fcp, fontsReady: perf.fontsReady, cls: Math.round(perf.cls * 10000) / 10000, lcpChain: perf.lcp.slice(-4), longTasks: { count: perf.longTasks.length, top: [...perf.longTasks].sort((a, b) => b - a).slice(0, 6) }, fonts: fontTimings };
console.log(JSON.stringify(out, null, 1));
writeFileSync('/tmp/lcp-probe.json', JSON.stringify(out));
await browser.close();
