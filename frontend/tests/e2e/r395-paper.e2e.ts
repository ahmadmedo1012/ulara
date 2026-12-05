/** r395-paper — the paper-kit wire-up's hermetic E2E belt (producer lane A).
 *
 * The lead's print documents are unit-tested in isolation
 * (tests/unit/PrintDocs-r395.test.tsx); THIS belt pins the three
 * student wire-up seats:
 *   - كشف الدرجات  → /student/results («طباعة» in the header pair)
 *   - الجدول الأسبوعي → /student/schedule («طباعة» in the header pair)
 *   - شهادة إتمام   → /achievements certs tab (completed+issued cards only)
 *
 * The preview overlay is the observable: a body-level dialog outside
 * #root carrying the document's Arabic name; window.print() itself is
 * stubbed (a real dialog would wedge the headless run).
 */
import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'STUDENT' });

const BASE = process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173';

async function openPrintPreview(page: import('@playwright/test').Page, path: string, printName: string) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: printName }).first().click();
  const host = page.locator('.print-doc-host');
  await expect(host).toBeVisible();
  // the contract the unit belt pins: the preview lives OUTSIDE #root
  const outsideRoot = await host.evaluate((el) => !el.closest('#root') && el.parentElement === document.body);
  expect(outsideRoot).toBe(true);
  return host;
}

test('results — طباعة opens the transcript preview with the real rows', async ({ page }) => {
  await page.addInitScript(() => {
    (window as { print?: () => void }).print = () => {};
    window.print = () => {};
  });
  const host = await openPrintPreview(page, '/student/results', 'طباعة');
  await expect(host.locator('.pdoc-title')).toHaveText('كشف الدرجات');
  await expect(host.getByText('مقدمة في الخوارزميات').first()).toBeVisible();
  await expect(host.getByText('قواعد البيانات').first()).toBeVisible();
  // a graded course prints its pct — through the ONE formatter
  await expect(host.locator('.pdoc-table').first()).toContainText('88');
  // toolbar carries the print affordance
  await expect(host.getByRole('button', { name: 'طباعة' })).toBeVisible();
  // close unwinds the body tag
  await host.getByRole('button', { name: /إغلاق/ }).click();
  await expect(host).toHaveCount(0);
  await expect(page.locator('.print-doc-host')).toHaveCount(0);
});

test('schedule — طباعة opens the weekly sheet grouped by day', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => {}; });
  const host = await openPrintPreview(page, '/student/schedule', 'طباعة');
  await expect(host.locator('.pdoc-title')).toHaveText('الجدول الدراسي الأسبوعي');
  await expect(host.locator('.pdoc-sched-day').first()).toBeVisible();
});

test('achievements — completed+issued certificate card carries طباعة and opens the certificate', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => {}; });
  await page.goto(`${BASE}/achievements`, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'الشهادات' }).click();
  // the fixture cert is COMPLETED + issuedAt → the affordance exists
  await expect(page.getByRole('button', { name: 'طباعة' })).toBeVisible();
  await page.getByRole('button', { name: 'طباعة' }).click();
  const host = page.locator('.print-doc-host');
  await expect(host).toBeVisible();
  await expect(host.locator('.pcert-title')).toHaveText('شهادة إتمام');
  await expect(host.getByText('أساسيات الخوارزميات')).toBeVisible();
  // the verification serial is the REAL record id
  await expect(host.getByText('crt_e2e_1')).toBeVisible();
});
