import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
await seedSession(ctx, STUDENT_USER, { theme: 'light' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.sidebar .nav-item')].slice(0, 4);
  return rows.map(el => {
    const fill = el.querySelector('.nav-fill');
    if (!fill) return { text: (el.textContent ?? '').trim().slice(0, 12), fill: 'NO_CHILD' };
    const cs = getComputedStyle(fill);
    return { text: (el.querySelector('.nav-label')?.textContent ?? '').trim().slice(0, 12),
      display: cs.display, transform: cs.transform, bg: cs.backgroundColor };
  });
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
