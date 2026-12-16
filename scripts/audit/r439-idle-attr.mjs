#!/usr/bin/env node
/** one-off: attribute the landing's idle rAF frames (fixed probe) */
import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const BASE = 'http://localhost:5199';

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', reducedMotion: 'no-preference' });
await installMockApi(context, { sessionUser: null });
await context.addInitScript(`(() => {
  const rawRaf = window.requestAnimationFrame.bind(window);
  window.__r439 = { otherFrames: 0, idleTags: [], tagIdle: false };
  window.requestAnimationFrame = (cb) => {
    const s = window.__r439;
    if (s.tagIdle && s.idleTags.length < 8) {
      try { throw new Error('tag'); } catch (e) { s.idleTags.push(String(e.stack).split('\\n').slice(2, 6).join(' <- ').slice(0, 300)); }
    }
    return rawRaf((t) => {
      if (s.tagIdle) s.otherFrames++;
      return cb(t);
    });
  };
})();`);
const page = await context.newPage();
await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const out = await page.evaluate(() => new Promise((res) => {
  const x = window.__r439;
  if (!x) { res({ err: 'no __r439' }); return; }
  x.otherFrames = 0; x.idleTags = []; x.tagIdle = true;
  setTimeout(() => {
    x.tagIdle = false;
    res({
      frames: x.otherFrames,
      tags: [...new Set(x.idleTags)].slice(0, 6),
      conductor: window.__sheetConductor ?? null,
      lenis: window.__ulaLenis ? { scrolling: window.__ulaLenis.isScrolling } : null,
      gsapTicker: typeof window.gsap !== 'undefined' ? 'exposed' : 'not-exposed',
      anims: document.getAnimations().length,
      infAnims: document.getAnimations().filter((a) => { try { return a.effect.getComputedTiming().iterations === Infinity; } catch { return false; } }).length,
    });
  }, 1300);
}));
console.log(JSON.stringify(out, null, 2));
await browser.close();
