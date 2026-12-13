/* r424-F7 VISUAL LOOK — downloads centre (authenticated student
 * surface, /student/downloads): masthead + register frame at 1440 +
 * 390. Counterpart: Apple Downloads / Arc download shelf (single
 * amber mark, ticket register). Waits out the page-enter settle
 * before framing (the campus-map lesson). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('downloads look — masthead and register', async ({ page }) => {
  await page.goto('/student/downloads', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/downloads-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/downloads-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/downloads-390tall.png` });
});
