import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
await seedSession(ctx, STUDENT_USER, { theme: 'dark' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
const out = await page.evaluate(() => {
  const bdi = [...document.querySelectorAll('.pf-page-meta bdi, bdi')].find(b => /ديسمبر|يناير/.test(b.textContent ?? ''));
  if (!bdi) return { found: false };
  const meta = bdi.closest('.pf-page-meta') ?? bdi.parentElement;
  const header = bdi.closest('.pf-page-header');
  const cs = getComputedStyle(bdi);
  const mcs = getComputedStyle(meta);
  const hcs = getComputedStyle(header);
  return { found: true, text: bdi.textContent?.slice(0, 30),
    bdiColor: cs.color, metaColor: mcs.color, headerBg: hcs.backgroundColor,
    theme: document.documentElement.dataset.theme };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
