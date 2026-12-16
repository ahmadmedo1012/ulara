import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
await seedSession(ctx, STUDENT_USER, { theme: 'light' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const out = await page.evaluate(() => {
  const meta = document.querySelector('.pf-page-meta');
  const before = getComputedStyle(meta).color;
  meta.style.setProperty('--neutral-0', '#ff0000');
  meta.style.setProperty('--neutral-900', '#00ff00');
  const after = getComputedStyle(meta).color;
  meta.style.removeProperty('--neutral-0');
  meta.style.removeProperty('--neutral-900');
  // and: force the winning declaration off
  return { before, after, colorNoVars: getComputedStyle(meta).color };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
