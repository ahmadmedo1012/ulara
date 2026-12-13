/* r424-F7 VISUAL LOOK — owner operational alerts: the alerts log,
 * severity chips, resolve door, at 1440 + 390. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'OWNER' });

test('owner alerts look — open alerts log', async ({ page }) => {
  await page.goto('/owner/alerts', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await expect(page.getByRole('heading', { name: /التنبيهات/ }).first()).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: `${SHOTS}/owner-alerts-1440.png` });
  await page.locator('.owner-alert-card').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/owner-alerts-log-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/owner-alerts-390.png` });
  await page.locator('.owner-alert-card').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/owner-alerts-log-390.png` });
});
