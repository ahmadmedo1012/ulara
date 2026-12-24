import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  for (const where of ['toolbar', 'empty results'] as const) {
    test(`${where} reset lets a keyboard reader immediately refine at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(where === 'toolbar' ? '/colleges?q=Engineering' : '/colleges?q=no-college-matches');
      const search = page.getByRole('searchbox');
      const reset = page.getByRole('button', { name: where === 'toolbar' ? 'إعادة تعيين' : 'مسح الفلترة' });
      await expect(reset).toBeVisible();
      await search.focus();
      await page.keyboard.press('Tab');
      if (where === 'empty results') await page.keyboard.press('Tab');
      await expect(reset).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/colleges$/);
      await expect(search).toHaveValue('');
      await expect(search).toBeFocused({ timeout: 2_000 });
      if (process.env.ULARA_PUBLIC_WAVE7_CAPTURES) {
        await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE7_CAPTURES}/college-reset-focused-${where.replace(' ', '-')}-${width}.png` });
      }
      await page.keyboard.type('Engineering');
      await expect(search).toHaveValue('Engineering');
      await expect(page).toHaveURL(/\/colleges\?q=Engineering$/);
      await expect(page.locator('a[href^="/colleges/clg_"]')).toHaveCount(1);
    });
  }
}
