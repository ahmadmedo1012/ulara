import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { OWNER_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: 'light' });
await installMockApi(context, { sessionUser: OWNER_USER });
await seedSession(context, OWNER_USER, { theme: 'light' });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message.slice(0, 150)));
await page.goto('http://127.0.0.1:4173/__design', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
const tb = page.getByRole('button', { name: 'نجاح' }).first();
await tb.scrollIntoViewIfNeeded();
await tb.click();
for (const t of [30, 100, 300, 1000, 3000, 6000]) {
  await page.waitForTimeout(t === 30 ? 30 : t - (t === 100 ? 30 : t === 300 ? 100 : t === 1000 ? 300 : t === 3000 ? 1000 : 3000));
  const n = await page.evaluate(() => document.querySelectorAll('.toast').length);
  console.log(`toast@${t}ms: ${n}`);
}
// keyboard path
await tb.focus();
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
console.log('toast after keyboard:', await page.evaluate(() => document.querySelectorAll('.toast').length));
await browser.close();
