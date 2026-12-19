import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { OWNER_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));
const browser = await chromium.launch();
for (const base of ['http://127.0.0.1:4174', 'http://127.0.0.1:4173']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: 'light' });
  await installMockApi(context, { sessionUser: OWNER_USER });
  await seedSession(context, OWNER_USER, { theme: 'light' });
  const page = await context.newPage();
  await page.goto(`${base}/__design`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(base.includes('4174') ? 3000 : 2200);
  const tb = page.getByRole('button', { name: 'نجاح' }).first();
  await tb.scrollIntoViewIfNeeded();
  await tb.click();
  await page.waitForTimeout(400);
  const n = await page.evaluate(() => document.querySelectorAll('.toast').length);
  console.log(`${base} → toast cards: ${n}`);
  await context.close();
}
await browser.close();
