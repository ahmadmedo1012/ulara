import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [1440, 1920]) {
  test(`Terms keeps the visible section in sync with Back and Forward at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/legal/terms');
    const toc = page.getByRole('navigation', { name: 'محتويات الوثيقة' });
    const account = page.locator('#terms-account');
    const operator = page.locator('#terms-operator');
    await toc.locator('a[href="#terms-account"]').press('Enter');
    await expect(account).toBeFocused();
    await expect(account).toBeInViewport();
    await toc.locator('a[href="#terms-operator"]').press('Enter');
    await expect(operator).toBeFocused();
    await expect(operator).toBeInViewport();

    await page.goBack();
    await expect(page).toHaveURL(/#terms-account$/);
    await expect(account).toBeInViewport({ timeout: 3_000 });
    await expect(operator).not.toBeInViewport();
    if (process.env.ULARA_PUBLIC_WAVE7_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE7_CAPTURES}/terms-back-account-${width}.png` });
    }
    await page.goForward();
    await expect(page).toHaveURL(/#terms-operator$/);
    await expect(operator).toBeInViewport({ timeout: 3_000 });
    await expect(account).not.toBeInViewport();
  });
}

test('a narrow cold document link still works with its contents rail hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/legal/terms#terms-account');
  await expect(page.locator('#terms-account')).toBeInViewport();
  await expect(page.locator('.r405-toc')).toBeHidden();
  if (process.env.ULARA_PUBLIC_WAVE7_CAPTURES) {
    await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE7_CAPTURES}/terms-cold-account-390.png` });
  }
});
