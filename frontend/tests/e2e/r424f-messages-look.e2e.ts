/* r424-F7 VISUAL LOOK — the shared messages inbox (student shell):
 * day groups, unread chip, sent «أنت:» prefix, reply door, rows at
 * 1440 + 390. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('messages inbox look — day groups and rows', async ({ page }) => {
  await page.goto('/student/messages');
  await page.waitForTimeout(1500);
  const log = page.locator('.r319s-page').first();
  await expect(log).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/messages-1440.png` });
  const box = await log.boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/messages-log-1440.png`,
      clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 900) },
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/messages-390.png` });
});
