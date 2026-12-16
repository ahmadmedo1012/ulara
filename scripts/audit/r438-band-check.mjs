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
  const h = document.querySelector('.r404-dash .pf-page-header');
  const t = document.querySelector('.pf-page-title');
  const m = document.querySelector('.pf-page-meta');
  return {
    bandBg: h ? getComputedStyle(h).backgroundColor : null,
    bandRadius: h ? getComputedStyle(h).borderRadius : null,
    titleColor: t ? getComputedStyle(t).color : null,
    metaColor: m ? getComputedStyle(m).color : null,
    metaText: m?.textContent?.slice(0, 20),
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
