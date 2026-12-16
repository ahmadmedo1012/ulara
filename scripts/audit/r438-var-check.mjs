import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme });
  await installMockApi(ctx, { sessionUser: STUDENT_USER });
  await seedSession(ctx, STUDENT_USER, { theme });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const out = await page.evaluate(() => {
    const meta = document.querySelector('.pf-page-meta');
    const cs = getComputedStyle(meta);
    return {
      theme: document.documentElement.dataset.theme,
      n0: cs.getPropertyValue('--neutral-0').trim(),
      n900: cs.getPropertyValue('--neutral-900').trim(),
      wSurface: cs.getPropertyValue('--w-surface').trim(),
      wInk: cs.getPropertyValue('--w-ink').trim(),
      color: cs.color,
    };
  });
  console.log(theme, JSON.stringify(out));
  await ctx.close();
}
await browser.close();
