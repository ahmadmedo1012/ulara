import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
await seedSession(ctx, STUDENT_USER, { theme: 'light' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
const out = await page.evaluate(() => {
  const sb = document.querySelector('nav.sidebar');
  const nav = document.querySelector('.sidebar-nav');
  const pill = document.querySelector('.sb-pill');
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), w: Math.round(b.width) }; };
  return {
    sidebar: sb ? { ...r(sb), inlineSize: getComputedStyle(sb).inlineSize, overflow: getComputedStyle(sb).overflow } : null,
    nav: nav ? { ...r(nav), clientW: nav.clientWidth, offsetW: nav.offsetWidth, scrollW: nav.scrollWidth, overflowY: getComputedStyle(nav).overflowY } : null,
    pill: pill ? r(pill) : null,
    htmlScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
