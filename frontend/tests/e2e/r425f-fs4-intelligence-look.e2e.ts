/* r425 FS4 VISUAL LOOK — «الذكاء الأكاديمي» (TEACHER role,
 * /teacher/intelligence). Counterpart: Linear People (severity
 * filters + per-person action). Shots: 1440 + 390, light + dark. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R425_SHOTS ?? process.env.R424_SHOTS ?? '/tmp/r425-shots';

test.use({ e2eRole: 'TEACHER', themeSeed: 'light' });

test('fs4 intelligence look — tier ladder + row actions', async ({ page }) => {
  await page.goto('/teacher/intelligence', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${SHOTS}/fs4-intelligence-1440-light.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs4-intelligence-390-light.png` });

  // dark twin
  await page.evaluate(() => {
    localStorage.setItem('ulara-theme', 'dark');
    document.documentElement.setAttribute('data-theme', 'dark');
  });
  await page.waitForTimeout(800);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs4-intelligence-1440-dark.png` });
});
