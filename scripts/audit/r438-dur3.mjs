import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
await installMockApi(ctx, { sessionUser: null });
await seedSession(ctx, null, { theme: 'light' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/login', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
const out = await page.evaluate(() => {
  const found = [];
  const roots = [document.documentElement, document.body];
  for (const el of [...document.querySelectorAll('body *'), ...roots]) {
    const cs = getComputedStyle(el);
    const all = [...cs.transitionDuration.split(',').map((v,i)=>['t',v.trim(),cs.transitionProperty.split(',')[i]]),
                 ...cs.animationDuration.split(',').map((v,i)=>['a',v.trim(),cs.animationName.split(',')[i]])];
    for (const [k, v, p] of all) if (v === '2s') found.push({ k, v, p, tag: el.tagName, cls: String(el.className).split(' ').slice(0,3).join('.') });
  }
  return found;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
