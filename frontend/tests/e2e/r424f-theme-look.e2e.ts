/* r424-F5 VISUAL LOOK — the settings theme seat + the toggle after a
 * light→dark flip: the cross-fade reveal origin, the segmented
 * toggle, and dark parity on the same page. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('theme seat look — toggle, flip, dark parity', async ({ page }) => {
  await page.goto('/student/settings');
  await page.waitForTimeout(1500);
  const seat = page.locator('.theme-toggle').first();
  await expect(seat).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/settings-1440-light.png` });
  const box = await seat.boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/theme-toggle-light.png`,
      clip: { x: Math.max(0, box.x - 220), y: Math.max(0, box.y - 40), width: box.width + 260, height: box.height + 80 },
    });
  }
  // r431: the seat is an APG radiogroup (ThemeToggle.tsx role="radio"
  // since f7d62dde) — querying role 'button' never matches and burned
  // the full 90s test timeout ×3 attempts on every CI run since Dec 13.
  await seat.getByRole('radio', { name: 'داكن' }).click();
  await page.waitForTimeout(1400);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({ path: `${SHOTS}/settings-1440-dark.png` });
  const darkBox = await seat.boundingBox();
  if (darkBox) {
    await page.screenshot({
      path: `${SHOTS}/theme-toggle-dark.png`,
      clip: { x: Math.max(0, darkBox.x - 220), y: Math.max(0, darkBox.y - 40), width: darkBox.width + 260, height: darkBox.height + 80 },
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/settings-390-dark.png` });
});
