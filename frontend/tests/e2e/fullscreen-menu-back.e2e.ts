import { expect, test } from './fixtures/e2e';

for (const width of [390, 1440]) {
  test.describe(`${width}px shell menu history`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('first browser Back closes the menu without leaving the current page', async ({ page }, info) => {
      const dashboard = '/student/dashboard';
      const schedule = '/student/schedule';
      const banner = page.getByRole('banner');
      const drawer = page.locator('#app-primary-navigation');
      const opener = width === 390
        ? page.locator('.topbar-mobile-toggle')
        : banner.getByRole('button', { name: 'القائمة الكاملة', exact: true });
      const fullscreen = page.locator('#fullscreen-menu');
      await page.goto(dashboard);
      if (width === 390) await opener.click();
      await drawer.locator(`a[href="${schedule}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${schedule}$`));
      await expect(opener).toHaveAttribute('aria-expanded', 'false');

      await opener.click();
      await expect(opener).toHaveAttribute('aria-expanded', 'true');
      await expect(width === 390 ? drawer : fullscreen).toBeVisible();
      await page.screenshot({ path: info.outputPath('menu-open.png'), animations: 'disabled' });
      await page.goBack();
      await expect(opener).toHaveAttribute('aria-expanded', 'false');
      const state = { width, pathname: new URL(page.url()).pathname };
      console.log('MENU_BACK ' + JSON.stringify(state));
      await page.screenshot({ path: info.outputPath('after-first-back.png'), animations: 'disabled' });
      expect(state.pathname, 'first Back dismisses the menu without leaving the schedule').toBe(schedule);
      await expect(opener).toBeFocused();
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`${dashboard}$`));
    });
  });
}


test.describe('1440px fullscreen menu handoffs', () => {
  test.use({ e2eRole: 'STUDENT', viewport: { width: 1440, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

  test('current link dismisses; another link navigates with one Back to its origin', async ({ page }) => {
    await page.goto('/student/dashboard');
    const launcher = page.getByRole('button', { name: 'القائمة الكاملة', exact: true });
    const menu = page.locator('#fullscreen-menu');
    await launcher.click();
    await menu.locator('a[href="/student/dashboard"]').click();
    await expect(menu).toHaveCount(0);
    await expect(launcher).toBeFocused();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await launcher.click();
    await menu.locator('a[href="/student/schedule"]').click();
    await expect(page).toHaveURL(/\/student\/schedule$/);
    await expect(menu).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect(menu).toHaveCount(0);
  });

  test('search handoff does not leave the closed menu in history', async ({ page }, info) => {
    await page.goto('/student/dashboard');
    const launcher = page.getByRole('button', { name: 'القائمة الكاملة', exact: true });
    await page.locator('#app-primary-navigation').locator('a[href="/student/schedule"]').click();
    await expect(page).toHaveURL(/\/student\/schedule$/);
    const menu = page.locator('#fullscreen-menu');
    const palette = page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' });
    await launcher.click();
    await menu.getByRole('button', { name: 'البحث والأوامر', exact: true }).click();
    await expect(menu).toHaveCount(0);
    await expect(palette.getByRole('combobox')).toBeFocused();
    await page.screenshot({ path: info.outputPath('search-handoff.png'), animations: 'disabled' });
    await page.goBack();
    await expect(palette).toHaveCount(0);
    await expect(page).toHaveURL(/\/student\/schedule$/);
    await expect(launcher).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect(menu).toHaveCount(0);
  });
});
