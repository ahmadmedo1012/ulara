import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference', hasTouch: true, isMobile: true });
await installMockApi(ctx, { sessionUser: null });
await seedSession(ctx, null, { theme: 'light' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  const found = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    for (const kind of ['transitionDuration', 'animationDuration']) {
      const vals = cs[kind].split(',').map(s => s.trim());
      const props = (kind === 'transitionDuration' ? cs.transitionProperty : cs.animationName).split(',').map(s => s.trim());
      vals.forEach((v, i) => {
        if (v === '2s' || v === '0.14s') {
          found.push({ v, kind, prop: props[i] ?? '?', tag: el.tagName, cls: String(el.className).split(' ').slice(0, 3).join('.'), id: el.id });
        }
      });
    }
  }
  return found;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
