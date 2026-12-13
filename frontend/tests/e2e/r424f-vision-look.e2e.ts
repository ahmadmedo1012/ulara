/* r424-F7 VISUAL LOOK — vision surface (authenticated AppShell page):
 * masthead + bands at 1440 + 390. Counterpart: Linear Insights masthead
 * / Vercel dashboard header band (single eyebrow, one amber mark). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('vision look — masthead and bands', async ({ page }) => {
  await page.goto('/vision', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/vision-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/vision-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/vision-390tall.png` });
});
