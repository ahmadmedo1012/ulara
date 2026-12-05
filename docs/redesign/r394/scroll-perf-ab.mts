#!/usr/bin/env tsx
/**
 * r394 W5 — scroll-perf A/B on the landing, the honest driver.
 *
 * The r387 instrument could not drive a synthetic scroll in this
 * headless chromium (Input.dispatchTouchEvent drags are a no-op here —
 * r387's known limitation). This probe drives REAL wheel input through
 * CDP (Input.dispatchMouseEvent type=mouseWheel), which scrolls the
 * page natively — the same path the user's wheel takes — under the
 * same 4× CPU throttle. Frame timings come from a rAF collector inside
 * the page; the walk covers the full sheet at a constant wheel rate.
 *
 * Metrics (identical definitions to r387, never loosened):
 *   · p95 frame ms over the scroll window (budget ≤ 24 ms);
 *   · frames > 50 ms per 1000 px scrolled (budget ≤ 2).
 *
 *   (cd frontend && npx vite preview --port 4173 --strictPort &)
 *   ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r394/scroll-perf-ab.mts --label after --out /tmp/perf
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';

const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] ?? d) : d; };
const label = arg('label', 'run');
const OUT = arg('out', '/tmp/perf');

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'no-preference', extraHTTPHeaders: { 'Accept-Language': 'ar' } });
await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch { /* */ } });
await seedSession(ctx, null, { theme: 'light' });
await installMockApi(ctx, { sessionUser: null, routes: standardRoutes() });
const page = await ctx.newPage();
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
await page.waitForTimeout(1200);

const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await cdp.send('Page.enable');

// the in-page frame collector
const docH = await page.evaluate(async () => {
  const frames: number[] = [];
  let last = performance.now();
  (window as any).__perfFrames = frames;
  (window as any).__perfLast = () => { const now = performance.now(); frames.push(now - last); last = now; };
  const docH = document.documentElement.scrollHeight;
  return docH;
});
await page.evaluate(() => { const f = (window as any).__perfLast; const loop = () => { f(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });

// drive REAL wheel input through CDP — the same path the user's wheel
// takes (native scroll; Lenis rides it on fine pointers, exactly as live)
const vh = 900;
const notch = Math.round(vh * 0.12);
for (let y = 0; y < docH - vh; y += notch) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 720, y: 450, deltaX: 0, deltaY: notch });
  await new Promise((r) => setTimeout(r, 16));
}
await new Promise((r) => setTimeout(r, 300));
const stats = await page.evaluate(() => {
  const frames: number[] = (window as any).__perfFrames;
  frames.shift(); // the first frame is startup noise
  const sorted = [...frames].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const over50 = frames.filter((f) => f > 50).length;
  return { frames: frames.length, p50: sorted[Math.floor(sorted.length * 0.5)] ?? 0, p95, over50, docH: document.documentElement.scrollHeight };
});
await browser.close();
mkdirSync(OUT, { recursive: true });
const px = stats.docH - 900;
const per1000 = +(stats.over50 / Math.max(1, px / 1000)).toFixed(2);
const result = { label, frames: stats.frames, p50: +stats.p50.toFixed(1), p95: +stats.p95.toFixed(1), over50: stats.over50, px, over50Per1000px: per1000, budgets: { p95: 24, over50Per1000px: 2 } };
writeFileSync(join(OUT, `perf-${label}.json`), JSON.stringify(result, null, 1));
console.log(`[PERF] doc ${stats.docH}px, vh 900, wheel walk with 4× throttle`);
console.log(`[PERF] ${label}: frames=${stats.frames} p50=${result.p50}ms p95=${result.p95}ms (≤24) over50=${stats.over50} → ${per1000}/1000px (≤2)`);
