/* r424-F7 VISUAL LOOK — the notifications drawer (bell panel):
 * grouped-day rows, unread dots, tones, empty/error states are
 * fixture-covered; this shot pins the composed surface. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('notifications drawer look — open panel', async ({ page }) => {
  await page.goto('/student/dashboard');
  await page.waitForTimeout(1500);
  const bell = page.locator('.topbar-notif').first();
  await expect(bell).toBeVisible();
  await bell.click();
  await page.waitForTimeout(1200);
  const panel = page.locator('.notification-panel');
  await expect(panel).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/notif-1440.png` });
  const box = await panel.boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/notif-panel-1440.png`,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height },
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/notif-390.png` });
});
