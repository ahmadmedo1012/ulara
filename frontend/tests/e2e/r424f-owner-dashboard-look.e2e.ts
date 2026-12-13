/* r424-F7 VISUAL LOOK — owner dashboard (OWNER role): masthead, KPI
 * band, work surfaces at 1440 + 390 + deep scroll. Counterpart: Linear
 * Insights / Vercel analytics home (one-glance command center). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'OWNER' });

test('owner dashboard look — masthead and bands', async ({ page }) => {
  await page.goto('/owner/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading', { name: /لوحة التحكم الرئيسية/ }).first()).toBeVisible({ timeout: 15000 });
  // Desktop band assertion: the KPI strip («إجمالي المستخدمين»)
  // must be in the frame at 1440 — the first shot caught an empty
  // page (skeleton below fold, mid-load), so wait for the datum.
  await expect(page.getByText('إجمالي المستخدمين').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/owner-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/owner-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/owner-390tall.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.35));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/owner-mid-1440.png` });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.7));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/owner-deep-1440.png` });
});
