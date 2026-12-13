/* r424-F7 VISUAL LOOK — admin dashboard (ADMIN role): masthead, KPI
 * band and lower surfaces at 1440 + 390. Counterpart: Stripe Dashboard /
 * Vercel project overview (KPI hierarchy, calm density). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'ADMIN' });

test('admin dashboard look — masthead and bands', async ({ page }) => {
  await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await expect(page.getByRole('heading', { name: /لوحة/ }).first()).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: `${SHOTS}/admin-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/admin-390.png` });
  // Long-viewport phone frame: catches cards clipped by the fold.
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/admin-390tall.png` });
  // Deep look: scroll the KPI band and following sections into frame.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.3));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/admin-mid-1440.png` });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.65));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/admin-deep-1440.png` });
});
