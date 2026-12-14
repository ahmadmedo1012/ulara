/* r425 FS1 VISUAL LOOK — «غرفة الدرس» (STUDENT role,
 * /student/lectures/lec_e2e_greedy). Counterpart: YouTube watch page +
 * Coursera lecture view (one tabbed instrument beside the player).
 * Shots: 1440 + 390, light + dark, outline tab + keys sheet. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R425_SHOTS ?? process.env.R424_SHOTS ?? '/tmp/r425-shots';

test.use({ e2eRole: 'STUDENT', themeSeed: 'light' });

test('fs1 lecture room look — tabbed panel + keys sheet', async ({ page }) => {
  // r431: never green in CI since d6d24a94 — every assertion passes, but
  // the sleep+screenshot stack (~9s nominal, 7 shots) exceeds the 90s
  // test budget on the 2-core CI runner (11.5s on a fast machine).
  // test.slow() doubles the budget to 180s; all assertions unchanged.
  test.slow();
  await page.goto('/student/lectures/lec_e2e_greedy', { waitUntil: 'domcontentloaded' });
  // (was waitForTimeout(2200) — the heading expect below already gates
  // readiness with its own 15s timeout; the blind sleep was pure waste.)
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/fs1-lecture-1440-light.png` });

  // notes tab: the form at the playhead
  await page.getByRole('tab', { name: /ملاحظاتي/ }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/fs1-lecture-1440-light-notes.png` });

  // full keyboard map behind «?» (click the page body first so the
  // last clicked tab button does not hold focus)
  await page.locator('h1').first().click();
  await page.keyboard.press('?');
  const dialogVisible = await page.getByRole('dialog', { name: /اختصارات لوحة المفاتيح/ }).isVisible().catch(() => false);
  if (!dialogVisible) {
    await page.getByRole('button', { name: 'خريطة المفاتيح الكاملة' }).click();
  }
  await expect(page.getByRole('dialog', { name: /اختصارات لوحة المفاتيح/ })).toBeVisible({ timeout: 8000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/fs1-lecture-1440-light-keys.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs1-lecture-390-light.png` });

  // dark twin
  await page.evaluate(() => {
    localStorage.setItem('ulara-theme', 'dark');
    document.documentElement.setAttribute('data-theme', 'dark');
  });
  await page.waitForTimeout(800);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/fs1-lecture-1440-dark.png` });
});
