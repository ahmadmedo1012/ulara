/* r424-F7 VISUAL LOOK — owner institutions console (authenticated
 * OWNER surface, /owner/institutions): masthead + register frame at
 * 1440 + 390. Counterpart: Linear workspace list / Vercel project
 * list (single amber mark, ticket register). Waits out the
 * page-enter settle before framing (the campus-map lesson). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'OWNER' });

test('owner institutions look — masthead and register', async ({ page }) => {
  await page.goto('/owner/institutions', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/owner-inst-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/owner-inst-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/owner-inst-390tall.png` });
});
