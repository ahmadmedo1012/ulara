/* r424-F7 VISUAL LOOK — owner content (OWNER role, /owner/content):
 * dashboard frame at 1440 + 390. Counterpart: Notion / Webflow
 * content settings (single amber mark, ticket register). Waits out
 * the page-enter settle before framing (the campus-map lesson). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'OWNER' });

test('owner content look — dashboard frame', async ({ page }) => {
  await page.goto('/owner/content', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/owner-content-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/owner-content-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/owner-content-390tall.png` });
});
