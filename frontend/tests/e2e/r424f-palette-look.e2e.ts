/* r424-F3 VISUAL LOOK — the ⌘K palette ranking at 1440 + 390:
 * empty state («الأخيرة» + quick actions), a ranked query, a miss. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('palette look — empty, ranked query, miss', async ({ page }) => {
  await page.goto('/student/dashboard');
  await expect(page.locator('.dline')).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(800);
  await expect(page.locator('.cmd-input')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/palette-1440-empty.png` });

  await page.locator('.cmd-input').fill('اختبارات');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/palette-1440-ranked.png` });

  await page.locator('.cmd-input').fill('امتحان');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/palette-1440-alias.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.cmd-input').fill('جدول');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/palette-390.png` });
});
