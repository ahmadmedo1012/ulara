/* r425 FS2 VISUAL LOOK — «المساعد الدراسي» (STUDENT role, /student/ai).
 * Counterpart: ChatGPT web (context you can see + searchable history).
 * Shots: 1440 + 390, light + dark. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R425_SHOTS ?? process.env.R424_SHOTS ?? '/tmp/r425-shots';

test.use({ e2eRole: 'STUDENT', themeSeed: 'light' });

test('fs2 assistant look — context line + conversation search', async ({ page }) => {
  await page.goto('/student/ai', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await expect(page.getByRole('textbox').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/fs2-assistant-1440-light.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs2-assistant-390-light.png` });

  // dark twin
  await page.evaluate(() => {
    localStorage.setItem('ulara-theme', 'dark');
    document.documentElement.setAttribute('data-theme', 'dark');
  });
  await page.waitForTimeout(800);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs2-assistant-1440-dark.png` });
});
