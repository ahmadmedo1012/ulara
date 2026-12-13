/* r424-F7 VISUAL LOOK — campus map (authenticated student surface,
 * /student/map): masthead + map frame at 1440 + 390. Counterpart:
 * Google Maps / Apple Maps frame discipline (single amber pin-accent,
 * no repeated chrome). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('campus map look — masthead and frame', async ({ page }) => {
  await page.goto('/student/map', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/campus-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/campus-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/campus-390tall.png` });
});
