import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const height of [844, 320]) {
  test(`Tab out from the public menu reveals the next focus at 390×${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height });
    await page.goto('/help');
    const header = page.getByRole('banner');
    const trigger = header.locator('.w369-nav-burger');
    const panel = header.locator('#p369-mobile-menu');
    const first = panel.getByRole('link', { name: 'الصفحة الرئيسية' });
    const signIn = panel.getByRole('link', { name: 'تسجيل الدخول' });
    const capabilities = page.getByRole('main').getByRole('link', { name: 'سجلّ القدرات', exact: true });

    await trigger.press('Enter');
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await trigger.press('Enter');
    await signIn.focus();
    await page.keyboard.press('Tab');
    await expect(capabilities).toBeFocused();
    await expect(panel).toBeHidden({ timeout: 3_000 });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => capabilities.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    })).toBe(true);
    if (process.env.ULARA_PUBLIC_WAVE4_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE4_CAPTURES}/nav-${height}.png` });
    }

    await trigger.press('Enter');
    const brand = header.getByRole('link', { name: 'أُلارا — الصفحة الرئيسية' });
    await page.keyboard.press('Shift+Tab');
    await expect(brand).toBeFocused();
    await expect(panel).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('link', { name: 'تخطَّ إلى المحتوى' })).toBeFocused();
    await expect(panel).toBeHidden();
  });
}

test('1440px public desktop navigation still follows the normal Tab order', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/help');
  const header = page.getByRole('banner');
  await expect(header.locator('.w369-nav-burger')).toBeHidden();
  await header.getByRole('link', { name: 'أُلارا — الصفحة الرئيسية' }).focus();
  await page.keyboard.press('Tab');
  await expect(header.getByRole('link', { name: 'القدرات', exact: true })).toBeFocused();
  if (process.env.ULARA_PUBLIC_WAVE4_CAPTURES) {
    await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE4_CAPTURES}/nav-desktop.png` });
  }
});
