import { expect, test } from './fixtures/e2e';

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const [width, motion] of [[390, 'reduce'], [1440, 'no-preference']] as const) {
  test(`Back and Forward restore landing sections at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto('/');
    const menu = width === 390 ? page.getByRole('dialog', { name: 'أُلارا' }) : page.getByRole('navigation', { name: 'التنقّل الرئيسي' });
    const select = async (group: string, link: string) => {
      if (width === 390) {
        await page.getByRole('button', { name: 'فتح القائمة' }).press('Enter');
        await menu.locator('summary').filter({ hasText: group }).press('Enter');
      } else {
        await menu.getByRole('button', { name: group }).press('Enter');
      }
      await menu.getByRole('link', { name: link }).press('Enter');
    };
    const faq = page.locator('#faq h2');
    const calculator = page.locator('#calculator h2');
    await select('الموارد', 'الأسئلة الشائعة');
    await expect(page).toHaveURL(/#faq$/);
    await expect(faq).toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(page.locator('#faq').getByRole('tab', { name: 'عن المنصة' })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#faq').getByRole('tab', { name: 'القيمة' })).toBeFocused();

    await select('المزايا', 'حاسبة الوقت');
    await expect(page).toHaveURL(/#calculator$/);
    await expect(calculator).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL(/#faq$/);
    await expect(faq).toBeInViewport({ timeout: 3_000 });
    await expect(calculator).not.toBeInViewport();
    if (process.env.ULARA_PUBLIC_WAVE6_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE6_CAPTURES}/faq-back-${width}.png` });
    }
    await page.goForward();
    await expect(page).toHaveURL(/#calculator$/);
    await expect(calculator).toBeInViewport({ timeout: 3_000 });
    await expect(faq).not.toBeInViewport();
    if (process.env.ULARA_PUBLIC_WAVE6_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE6_CAPTURES}/calculator-forward-${width}.png` });
    }
  });
}

test('the native fragment and traversal work without the Navigation API', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
  await page.goto('/#faq');
  await expect(page.locator('#faq h2')).toBeInViewport();
  const button = page.getByRole('button', { name: 'فتح القائمة' });
  await button.press('Enter');
  const menu = page.getByRole('dialog', { name: 'أُلارا' });
  await menu.locator('summary').filter({ hasText: 'المزايا' }).press('Enter');
  await menu.getByRole('link', { name: 'حاسبة الوقت' }).press('Enter');
  await expect(page.locator('#calculator h2')).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/#faq$/);
  await expect(page.locator('#faq h2')).toBeInViewport({ timeout: 3_000 });
  await page.goForward();
  await expect(page).toHaveURL(/#calculator$/);
  await expect(page.locator('#calculator h2')).toBeInViewport({ timeout: 3_000 });
});
