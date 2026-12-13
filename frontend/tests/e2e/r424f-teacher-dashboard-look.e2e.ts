/* r424-F7 VISUAL LOOK — teacher dashboard: masthead, performance
 * band, today strip, at 1440 + 390. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'TEACHER' });

test('teacher dashboard look — masthead and bands', async ({ page }) => {
  await page.goto('/teacher/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await expect(page.getByRole('heading', { name: /لوحة الأستاذ/ }).first()).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: `${SHOTS}/teacher-dash-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/teacher-dash-390.png` });
});
