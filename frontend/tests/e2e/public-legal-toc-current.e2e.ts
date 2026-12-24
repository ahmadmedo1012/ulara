import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [1440, 1920]) {
  test(`Terms contents marks the section the reader reaches at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/legal/terms');
    const toc = page.getByRole('navigation', { name: 'محتويات الوثيقة' });
    const account = toc.locator('a[href="#terms-account"]');
    await account.press('Enter');
    await expect(page.locator('#terms-account')).toBeInViewport();
    await expect(account).toHaveAttribute('aria-current', 'location', { timeout: 3_000 });
    await expect(toc.locator('[data-current]')).toHaveCount(1);
    if (process.env.ULARA_PUBLIC_WAVE7_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE7_CAPTURES}/terms-toc-current-${width}.png` });
    }

    // Scroll without changing the URL; the index follows the reading line,
    // not the last pressed link or only headings overlapping a small band.
    const content = page.locator('#terms-content');
    await content.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await expect(page).toHaveURL(/#terms-account$/);
    await expect(toc.locator('a[href="#terms-content"]')).toHaveAttribute('aria-current', 'location');
    await expect(account).not.toHaveAttribute('aria-current', 'location');
    await page.setViewportSize({ width, height: 960 });
    await expect(toc.locator('a[href="#terms-content"]')).toHaveAttribute('aria-current', 'location');
    await expect(toc.locator('[data-current]')).toHaveCount(1);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(toc.locator('[aria-current]')).toHaveCount(0);
  });
}
