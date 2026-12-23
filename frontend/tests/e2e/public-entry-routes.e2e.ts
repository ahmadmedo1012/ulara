import { expect, test } from './fixtures/e2e';

test('a cold legacy recovery URL replaces itself with the usable recovery route', async ({ page }) => {
  await page.goto('/help');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.goto('/forgot-password');
  await expect(page).toHaveURL(/\/auth\/forgot-password$/);
  await expect(page.getByRole('heading', { level: 1, name: 'استعادة كلمة المرور' })).toBeVisible();
  await expect(page.locator('main input[type="email"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'إرسال رابط الاستعادة' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/help$/);
});

for (const theme of ['light', 'dark'] as const) {
  test.describe(`contact section (${theme})`, () => {
    test.use({ themeSeed: theme, reducedMotion: 'reduce' });

    test('keyboard and pointer jump to the focused available-channel heading', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      for (const activation of ['keyboard', 'pointer'] as const) {
        await page.goto('/contact');
        const jump = page.getByRole('link', { name: 'اطّلع على القناة المتاحة' });
        const heading = page.getByRole('heading', { level: 2, name: 'القناة المتاحة' });
        await expect(jump).toHaveAttribute('href', '#contact-channel');
        if (activation === 'keyboard') await jump.press('Enter');
        else await jump.click();
        await expect(page).toHaveURL(/\/contact#contact-channel$/);
        await expect(heading).toBeFocused();
        await expect(heading).toBeInViewport({ ratio: 1 });
        await expect(heading).toHaveCSS('outline-style', 'solid');
        await expect(heading).toHaveCSS('outline-width', '2px');
        await expect(page.getByRole('link', { name: 'افتح نموذج إنشاء الحساب' })).toHaveAttribute('href', '/auth/register');
        const captureRoot = process.env.ULARA_PUBLIC_ENTRY_CAPTURES;
        if (captureRoot && activation === 'keyboard') {
          await page.screenshot({ path: `${captureRoot}/contact-focus-${theme}.png`, animations: 'disabled' });
        }
      }
    });
  });
}
