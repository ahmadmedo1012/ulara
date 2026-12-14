/* r424-F2 VISUAL LOOK — the teacher grade-entry grid at 1440 + 390:
 * keyboard cursor, live share, saved state. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'TEACHER' });

test('gradebook look — entry grid, keyboard walk', async ({ page }) => {
  await page.goto('/teacher/grades');
  await expect(page.getByText('إدخال الدرجات الفصليّة')).toBeVisible();
  await page.waitForTimeout(1500);
  const scores = page.getByPlaceholder('0 – 100');
  const count = await scores.count();
  if (count > 0) {
    await scores.first().fill('85');
    await scores.first().press('ArrowDown');
    if (count > 1) await scores.nth(1).fill('64');
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: `${SHOTS}/grades-1440-entry.png` });
  /* r427: the anchor target sits BELOW the first fold now (the page's
     head grew its eyebrow/meta rows) — page.screenshot clips against
     the current viewport, so an unscrolled clip lands outside the
     image. A reader arrives by the «إدخال الدرجات» anchor; the belt
     rides the same scroll, then clips. */
  await page.locator('#grade-entry').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const box = await page.locator('#grade-entry').boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/grade-entry-1440.png`,
      clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 900) },
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/grades-390-entry.png` });
  await page.locator('#grade-entry').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const box2 = await page.locator('#grade-entry').boundingBox();
  if (box2) {
    await page.screenshot({
      path: `${SHOTS}/grade-entry-390.png`,
      clip: { x: box2.x, y: box2.y, width: box2.width, height: Math.min(box2.height, 844) },
    });
  }
});
