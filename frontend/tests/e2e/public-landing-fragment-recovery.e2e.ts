import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`a malformed copied fragment leaves the landing accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/#%E0%A4%A');
    await expect(page.locator('.terminal-home').getByRole('heading', { level: 1 })).toBeVisible({ timeout: 5_000 });
    await expect(page).toHaveURL(/\/#%E0%A4%A$/);
    await expect(page.getByRole('heading', { name: 'حدث خطأ غير متوقّع' })).toHaveCount(0);
    if (process.env.ULARA_PUBLIC_WAVE5_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE5_CAPTURES}/malformed-landing-${width}.png` });
    }

    // The regular menu can still take the visitor to a known section.
    if (width === 390) {
      await page.getByRole('button', { name: 'فتح القائمة' }).press('Enter');
      const menu = page.getByRole('dialog', { name: 'أُلارا' });
      await menu.locator('summary').filter({ hasText: 'المزايا' }).press('Enter');
      await menu.getByRole('link', { name: 'خطوات العمل' }).press('Enter');
      await expect(menu).toBeHidden();
    } else {
      await page.getByRole('button', { name: 'المزايا', exact: true }).press('Enter');
      await page.getByRole('navigation', { name: 'التنقّل الرئيسي' }).getByRole('link', { name: 'خطوات العمل' }).press('Enter');
    }
    await expect(page).toHaveURL(/\/#journey$/);
    await expect(page.locator('#journey')).toBeInViewport();
  });
}

test('a known encoded fragment still scrolls; a valid but unknown fragment still renders', async ({ page }) => {
  await page.goto('/#%6Aourney');
  await expect(page.locator('#journey')).toBeInViewport();
  // A full reload exercises the mount-time fragment handling again.
  await page.goto('/?public-fragment-test=1#not-a-section');
  await expect(page.locator('.terminal-home').getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/#not-a-section$/);
});
