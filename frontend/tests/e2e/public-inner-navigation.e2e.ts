import { expect, test } from './fixtures/e2e';

for (const theme of ['light', 'dark'] as const) {
  test.describe(`public inner navigation (${theme})`, () => {
    test.use({ themeSeed: theme, reducedMotion: 'reduce' });

    test('the destination panel is usable wherever its trigger is shown', async ({ page }) => {
      await page.setViewportSize({ width: 900, height: 768 });
      await page.goto('/capabilities');
      const header = page.getByRole('banner');
      const trigger = header.locator('.w369-nav-burger');
      const panel = header.locator('#p369-mobile-menu');
      const themeControl = header.locator('.w369-nav-actions');
      const desktopLinks = header.getByRole('navigation', { name: 'صفحات المنصّة' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      for (const width of [900, 901, 1024, 1100]) {
        await test.step(`${width}px`, async () => {
          await page.setViewportSize({ width, height: 768 });
          await expect(trigger).toHaveAttribute('aria-expanded', 'false');
          await expect(desktopLinks).toBeHidden();
          if (width > 900) await expect(themeControl).toBeVisible();
          else await expect(themeControl).toBeHidden();

          await trigger.press('Enter');
          await expect(trigger).toHaveAttribute('aria-expanded', 'true');
          await expect(panel.getByRole('link', { name: 'القدرات' })).toHaveAttribute('aria-current', 'page');
          const panelTheme = panel.getByRole('radiogroup', { name: 'السمة' });
          const panelLogin = panel.getByRole('link', { name: 'تسجيل الدخول' });
          if (width > 900) {
            await expect(panelTheme).toBeHidden();
            await expect(panelLogin).toBeHidden();
          } else {
            await expect(panelTheme).toBeVisible();
            await expect(panelLogin).toBeVisible();
          }
          if (process.env.ULARA_PUBLIC_NAV_CAPTURES) {
            await page.screenshot({ path: `${process.env.ULARA_PUBLIC_NAV_CAPTURES}/open-${width}-${theme}.png`, animations: 'disabled' });
          }
          const first = panel.getByRole('link', { name: 'الصفحة الرئيسية' });
          await expect(first).toBeInViewport();
          await page.keyboard.press('Tab');
          await expect(first).toBeFocused();
          await page.keyboard.press('Escape');
          await expect(trigger).toBeFocused();
          await expect(trigger).toHaveAttribute('aria-expanded', 'false');
          await expect(panel).toBeHidden();

          await trigger.click();
          await expect(panel).toBeVisible();
          await trigger.click();
          await expect(trigger).toHaveAttribute('aria-expanded', 'false');
          await expect(panel).toBeHidden();
        });
      }

      await page.setViewportSize({ width: 1101, height: 768 });
      await expect(trigger).toBeHidden();
      await expect(panel).toBeHidden();
      await expect(desktopLinks.getByRole('link', { name: 'القدرات' })).toBeVisible();
      await expect(themeControl).toBeVisible();

      await page.setViewportSize({ width: 1024, height: 768 });
      await trigger.click();
      await panel.getByRole('link', { name: 'المساعدة' }).click();
      await expect(page).toHaveURL(/\/help$/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await expect(panel).toBeHidden();
    });
  });
}
