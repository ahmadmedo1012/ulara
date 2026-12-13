/* r424-F7 VISUAL LOOK — the student AI assistant: welcome deck,
 * suggestion cards, chat canvas + composer, at 1440 + 390. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('AI assistant look — welcome deck and composer', async ({ page }) => {
  await page.goto('/student/ai', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await expect(page.getByRole('textbox').first()).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: `${SHOTS}/assistant-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/assistant-390.png` });
});
