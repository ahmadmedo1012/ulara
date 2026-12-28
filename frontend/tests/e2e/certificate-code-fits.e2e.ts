import { test, expect } from '@playwright/test';
import { installMockApi } from './fixtures/mock-transport';

/** A certificate code must be readable in full on a phone; W is the widest letter it can hold. */
for (const width of [320, 360, 390]) {
  test(`the whole certificate code shows in its box at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await installMockApi(page.context(), { sessionUser: null });
    await page.goto('/verify/WWWWWWWWWWWWWWWW');
    const box = page.getByLabel('رمز الشهادة');
    await expect(box).toHaveValue('WWWW-WWWW-WWWW-WWWW');
    await page.evaluate(() => document.fonts.ready);
    const hidden = await box.evaluate((el: HTMLInputElement) => el.scrollWidth - el.clientWidth);
    expect(hidden).toBeLessThanOrEqual(0);
  });
}
