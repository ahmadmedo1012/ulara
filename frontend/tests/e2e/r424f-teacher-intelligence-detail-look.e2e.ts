/* r424-F7 VISUAL LOOK — teacher intelligence detail (TEACHER role,
 * /teacher/intelligence/offr_e2e_algorithms): detail frame at 1440 + 390. Counterpart:
 * Linear People (single amber mark, ticket register). Waits out
 * the page-enter settle before framing (the campus-map lesson). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'TEACHER' });

test('teacher intelligence detail look — detail frame', async ({ page }) => {
  await page.goto('/teacher/intelligence/offr_e2e_algorithms', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/teacher-intelligence-detail-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/teacher-intelligence-detail-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/teacher-intelligence-detail-390tall.png` });
});
