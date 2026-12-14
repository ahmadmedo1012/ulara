/* r425 FS3 VISUAL LOOK — «مركز المعلّم» (TEACHER role,
 * /teacher/dashboard). Counterpart: Google Classroom home (today's
 * work first). Shots: 1440 + 390, light + dark, WorkNow strip. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R425_SHOTS ?? process.env.R424_SHOTS ?? '/tmp/r425-shots';

test.use({ e2eRole: 'TEACHER', themeSeed: 'light' });

test('fs3 teacher center look — work-now strip', async ({ page }) => {
  await page.goto('/teacher/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await expect(page.getByRole('heading', { name: /لوحة الأستاذ/ }).first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${SHOTS}/fs3-teacher-1440-light.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs3-teacher-390-light.png` });

  // dark twin
  await page.evaluate(() => {
    localStorage.setItem('ulara-theme', 'dark');
    document.documentElement.setAttribute('data-theme', 'dark');
  });
  await page.waitForTimeout(800);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs3-teacher-1440-dark.png` });
});
