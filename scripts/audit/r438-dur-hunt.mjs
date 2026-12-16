import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const out = await page.evaluate(() => {
  const found = {};
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    for (const d of [...cs.transitionDuration.split(','), ...cs.animationDuration.split(',')]) {
      const v = d.trim();
      if (v === '0.25s' || v === '2s') {
        // find the matching property name
        const tprop = cs.transitionProperty.split(',').map(s => s.trim());
        const idx = cs.transitionDuration.split(',').map(s => s.trim()).indexOf(v);
        const key = v + ' | ' + (cs.animationName !== 'none' ? 'anim:' + cs.animationName : 'trans:' + (tprop[idx] ?? '?')) + ' | ' + el.tagName + '.' + String(el.className).split(' ').slice(0, 2).join('.');
        found[key] = (found[key] ?? 0) + 1;
      }
    }
  }
  return found;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
