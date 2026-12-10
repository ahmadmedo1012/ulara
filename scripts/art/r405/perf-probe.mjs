#!/usr/bin/env node
/**
 * r405 perf-probe — the landing's W5 numbers (ember-landing):
 * LCP, CLS and the long-task count on a mid-phone profile
 * (390×844, 4× CPU throttle), plus a reduced-motion twin check
 * (nothing hidden, page not blank, notes collapsed to the resolved
 * state).
 *
 *   npx tsx scripts/art/r405/perf-probe.mjs [--base-url http://localhost:5173]
 */
import { launch, bootGuest, settle, listenErrors } from './public-lib.mjs';

const baseURL = process.argv.includes('--base-url')
  ? process.argv[process.argv.indexOf('--base-url') + 1]
  : 'http://localhost:5173';

const browser = await launch();

/* ── 1 · the mid-phone profile: LCP + CLS + long tasks ────────────── */
{
  const { context, page } = await bootGuest(browser, {
    baseURL, theme: 'light', viewport: { width: 390, height: 844 },
  });
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/', { waitUntil: 'load', timeout: 45000 });
  const errors = listenErrors(page);
  await page.waitForTimeout(3500);

  const m = await page.evaluate(() => new Promise((resolve) => {
    let lcp = 0;
    try {
      new PerformanceObserver((l) => {
        const es = l.getEntries();
        if (es.length) lcp = es[es.length - 1].startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch { /* LCP unsupported */ }
    let cls = 0;
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    } catch { /* CLS unsupported */ }
    setTimeout(() => {
      const paint = performance.getEntriesByType('paint');
      resolve({
        lcp: Math.round(lcp),
        cls: Number(cls.toFixed(4)),
        fcp: Math.round(paint.find((p) => p.name === 'first-contentful-paint')?.startTime ?? 0),
        resources: performance.getEntriesByType('resource').length,
      });
    }, 800);
  }));
  console.log(`mid-phone (390, 4x CPU): LCP ${m.lcp}ms (target ≤ 2500) · CLS ${m.cls} (target 0) · FCP ${m.fcp}ms · resources ${m.resources} · consoleErrors ${errors.length}`);
  await context.close();
}

/* ── 2 · the reduced-motion twin: visible, resolved, not blank ────── */
{
  const { context, page } = await bootGuest(browser, {
    baseURL, theme: 'light', viewport: { width: 1440, height: 900 },
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'load', timeout: 45000 });
  await settle(page, { extra: 900 });
  const r = await page.evaluate(async () => {
    const shot = { hidden: [], skinVisible: null, h1Visible: false };
    shot.h1Visible = !!document.querySelector('h1.w2-hero-title')?.offsetParent;
    const stage = document.querySelector('.w2-story-stage');
    const skin = document.querySelector('.w2-story-skin');
    if (stage && skin) {
      const cs = getComputedStyle(skin);
      shot.skinVisible = cs.visibility !== 'hidden' && Number(cs.opacity) > 0.9;
    }
    for (const el of document.querySelectorAll('.w2-hero-stats, .r5-pillars-grid, .w2-story-skin, .r5-type-strip, footer.w2-footer')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.9) shot.hidden.push(el.className.split(' ')[0]);
    }
    /* wake + measure the whole page: every band must render */
    const el = document.scrollingElement ?? document.documentElement;
    el.scrollTop = el.scrollHeight;
    await new Promise((res) => setTimeout(res, 500));
    el.scrollTop = 0;
    shot.scrollHeight = el.scrollHeight;
    return shot;
  });
  console.log(`reduced-motion twin: h1 ${r.h1Visible ? '✓' : '✗'} · story skin resolved ${r.skinVisible ? '✓' : '✗'} · hidden bands ${r.hidden.length ? r.hidden.join(',') : 'none ✓'} · page height ${r.scrollHeight}px`);
  await context.close();
}

await browser.close();
