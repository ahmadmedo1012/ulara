import { expect, test } from '@playwright/test';

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const) {
  test(`r397 visual smoke — ${viewport.name}`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/');
    await expect(page.locator('.exp-root')).toBeVisible({ timeout: 15000 });

    await expect(page.locator('.w369-exp-layer')).toHaveCount(1);
    await expect(page.locator('body')).toHaveClass(/w369-exp-open/);
    await expect(page.locator('.guest-reveal-inner')).toHaveCSS('clip-path', 'none');

    const point = await page.evaluate(() => {
      const element = document.elementFromPoint(innerWidth / 2, 35);
      return {
        text: element?.textContent?.trim(),
        tag: element?.tagName,
      };
    });
    expect(point.tag).not.toBe('BODY');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
    expect(pageErrors).toEqual([]);
  });
}
