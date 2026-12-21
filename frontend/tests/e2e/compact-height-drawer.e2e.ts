import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

// An element can be inside the browser viewport yet clipped by the drawer's
// inner scrollport. Verify the entire control, and confirm it wins hit testing.
async function isExposed(control: Locator) {
  return control.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const owner = el.closest('.sidebar-nav') ?? el.closest('.sidebar');
    const bounds = owner?.getBoundingClientRect();
    if (!bounds || rect.height < 44 || rect.width < 44) return false;
    return rect.top >= Math.max(0, bounds.top) - 1
      && rect.bottom <= Math.min(innerHeight, bounds.bottom) + 1
      && el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
  });
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`compact-height drawer (${theme})`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: theme, reducedMotion: 'reduce' });

    test('landscape shows immediate destinations with pinned touch targets and keyboard controls', async ({ page }, info) => {
      await page.setViewportSize({ width: 740, height: 320 });
      await page.goto('/student/dashboard');
      const launcher = page.locator('.topbar-mobile-toggle');
      const rail = page.locator('#app-primary-navigation');
      const close = rail.getByRole('button', { name: 'إغلاق القائمة' });
      const nav = rail.locator('.sidebar-nav');
      const active = nav.locator('[aria-current="page"]');
      const timetable = nav.getByRole('link', { name: 'الجدول الدراسي' });
      const themeChoice = rail.getByRole('radio', { checked: true });
      const tour = rail.getByRole('button', { name: 'إعادة عرض الجولة' });

      await launcher.press('Enter');
      await expect(close).toBeFocused();
      if (process.env.ULARA_DRAWER_CAPTURES) {
        const png = `${process.env.ULARA_DRAWER_CAPTURES}/landscape-${theme}.png`;
        await page.screenshot({ path: png, animations: 'disabled' });
        await info.attach('landscape open', { path: png, contentType: 'image/png' });
      }
      await expect.poll(() => isExposed(active)).toBe(true);
      await expect.poll(() => isExposed(timetable)).toBe(true);
      for (const control of [close, themeChoice, tour]) {
        await expect.poll(() => isExposed(control)).toBe(true);
      }

      await page.keyboard.press('Shift+Tab');
      await expect(tour).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(active).toBeFocused();

      // Only the route list scrolls; footer actions and close stay visible.
      await nav.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      expect(await nav.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      for (const control of [close, themeChoice, tour]) {
        await expect.poll(() => isExposed(control)).toBe(true);
      }
      await page.keyboard.press('Escape');
      await expect(launcher).toBeFocused();
      await expect(launcher).toHaveAttribute('aria-expanded', 'false');
      await expect(rail).toHaveJSProperty('inert', true);

      // Rotate with the drawer open: portrait keeps its existing tall sheet.
      await launcher.press('Enter');
      await page.setViewportSize({ width: 320, height: 740 });
      await expect(close).toBeFocused();
      await expect(rail.locator('.sidebar-footer')).toHaveCSS('flex-direction', 'column');
      if (process.env.ULARA_DRAWER_CAPTURES) {
        await page.screenshot({ path: `${process.env.ULARA_DRAWER_CAPTURES}/portrait-${theme}.png`, animations: 'disabled' });
      }
      await timetable.click();
      await expect(page).toHaveURL(/\/student\/schedule$/);
      await expect(rail).toHaveJSProperty('inert', true);
      await page.goBack();
      await expect(page).toHaveURL(/\/student\/dashboard$/);
      await expect(launcher).toHaveAttribute('aria-expanded', 'false');
    });
  });
}
