import { expect, test } from './fixtures/e2e';

for (const route of [
  { role: 'STUDENT', start: '/student/dashboard', next: '/student/schedule', label: 'الجدول الدراسي' },
  { role: 'OWNER', start: '/owner/dashboard', next: '/owner/realtime', label: 'المراقبة الحية' },
] as const) {
  test.describe(route.role, () => {
    test.use({ e2eRole: route.role, viewport: { width: 1440, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('desktop full menu closes on selection and can reopen on the destination', async ({ page }, info) => {
      await page.goto(route.start);
      const launcher = page.getByRole('banner').getByRole('button', { name: 'القائمة الكاملة', exact: true });
      const menu = page.locator('#fullscreen-menu');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (let i = 0; i < 60 && !(await launcher.evaluate(el => el === document.activeElement)); i++) {
        await page.keyboard.press('Tab');
      }
      await expect(launcher).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(launcher).toHaveAttribute('aria-expanded', 'true');
      await expect(menu.getByRole('link', { name: route.label, exact: true })).toBeVisible();
      const destination = menu.locator(`a[href="${route.next}"]`);
      await expect.poll(async () => menu.evaluate(el => el.contains(document.activeElement))).toBe(true);
      for (let i = 0; i < 14 && !(await destination.evaluate(el => el === document.activeElement)); i++) {
        await page.keyboard.press('Tab');
      }
      await expect(destination).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`${route.next}$`));
      await expect(menu).toHaveCount(0);
      await expect(launcher).toHaveAttribute('aria-expanded', 'false');
      await expect(launcher).toBeFocused();
      await expect(page.getByRole('banner').locator('.topbar-title')).toContainText(route.label);

      await page.keyboard.press('Enter');
      const state = await launcher.evaluate(el => ({
        route: location.pathname,
        expanded: el.getAttribute('aria-expanded'),
        dialogMounted: Boolean(document.getElementById('fullscreen-menu')),
        dialogClosing: document.getElementById('fullscreen-menu')?.getAttribute('data-closing'),
      }));
      console.log('FSM_REOPEN ' + JSON.stringify({ role: route.role, ...state }));
      await page.screenshot({ path: info.outputPath('after-reopen.png'), animations: 'disabled' });
      await expect(launcher).toHaveAttribute('aria-expanded', 'true', { timeout: 1800 });
      await expect(menu.locator(`a[href="${route.next}"]`)).toHaveAttribute('aria-current', 'page');
      await expect.poll(async () => menu.evaluate(el => el.contains(document.activeElement))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await expect(launcher).toBeFocused();
    });
  });
}

test.describe('390px drawer control', () => {
  test.use({ e2eRole: 'STUDENT', viewport: { width: 390, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

  test('mobile launcher and drawer still open, navigate, reopen and close', async ({ page }, info) => {
    await page.goto('/student/dashboard');
    const banner = page.getByRole('banner');
    const launcher = banner.locator('.topbar-mobile-toggle');
    const drawer = page.locator('#app-primary-navigation');
    const close = drawer.getByRole('button', { name: 'إغلاق القائمة', exact: true });
    const schedule = drawer.locator('a[href="/student/schedule"]');
    await expect(launcher).toBeVisible();
    await expect(page.locator('.topbar-fsm-trigger')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(launcher).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(close).toBeFocused();
    for (let i = 0; i < 16 && !(await schedule.evaluate(el => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(schedule).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/student\/schedule$/);
    await expect(drawer).toHaveJSProperty('inert', true);
    await expect(launcher).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(close).toBeFocused();
    await expect(schedule).toHaveAttribute('aria-current', 'page');
    await page.screenshot({ path: info.outputPath('after-reopen.png'), animations: 'disabled' });
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveJSProperty('inert', true);
    await expect(launcher).toBeFocused();
  });
});
