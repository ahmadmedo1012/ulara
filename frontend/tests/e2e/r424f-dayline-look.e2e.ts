/* r424-F1 VISUAL LOOK (not a pinned assertion suite — shots for the
 * side-by-side loop). Student dashboard at 1440 + 390, light + dark,
 * at rest and scrubbed to 13:00. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('dayline look — desktop light, rest + scrubbed', async ({ page }) => {
  await page.goto('/student/dashboard');
  await expect(page.locator('.dline')).toBeVisible();
  await expect(page.locator('.dline-range')).toBeVisible();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${SHOTS}/dash-1440-light-rest.png` });
  const box = await page.locator('.dline').boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/dayline-1440-light-rest.png`,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height },
    });
  }
  const range = page.locator('.dline-range');
  const bb = await range.boundingBox();
  if (bb) {
    /* 13:00 inside the fitted 08:30–15:30 window ≈ 64% of the track */
    await page.mouse.click(bb.x + bb.width * 0.64, bb.y + bb.height / 2);
  }
  await page.waitForTimeout(600);
  await expect(page.locator('.dline-block[data-state=current]')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/dash-1440-light-scrubbed.png` });
  const box2 = await page.locator('.dline').boundingBox();
  if (box2) {
    await page.screenshot({
      path: `${SHOTS}/dayline-1440-light-scrubbed.png`,
      clip: { x: box2.x, y: box2.y, width: box2.width, height: box2.height },
    });
  }
});

test('dayline look — phone light + dark', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/student/dashboard');
  await expect(page.locator('.dline')).toBeVisible();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${SHOTS}/dash-390-light.png` });
  const box = await page.locator('.dline').boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/dayline-390-light.png`,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height },
    });
  }
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/dash-390-dark.png` });
  const boxD = await page.locator('.dline').boundingBox();
  if (boxD) {
    await page.screenshot({
      path: `${SHOTS}/dayline-390-dark.png`,
      clip: { x: boxD.x, y: boxD.y, width: boxD.width, height: boxD.height },
    });
  }
});
