/* r424-F7 VISUAL LOOK — document viewer (authenticated surface,
 * /document/:filename): masthead + sheet frame at 1440 + 390.
 * Counterpart: Apple Books page frame / Adobe Reader sheet (quiet
 * paper, one amber mark). Waits out the page-enter settle before
 * framing (the campus-map lesson). The tiny fixture PDF renders the
 * real viewer chrome (the mock serves /files/papers/*). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('document viewer look — masthead and sheet', async ({ page }) => {
  await page.goto('/document/demo.pdf', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/docviewer-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/docviewer-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/docviewer-390tall.png` });
});
