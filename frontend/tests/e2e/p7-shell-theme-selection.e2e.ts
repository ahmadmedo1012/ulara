import { test, expect } from './fixtures/e2e';

for (const theme of ['light', 'dark'] as const) {
  test.describe(`Shell theme selection in forced colors (${theme})`, () => {
    test.use({
      e2eRole: 'TEACHER',
      themeSeed: theme,
      colorScheme: theme,
      forcedColors: 'active',
      viewport: { width: 390, height: 844 },
    });

    test('marks only the checked radio without replacing its keyboard focus ring', async ({ page }) => {
      await page.goto('/teacher/dashboard');
      const launcher = page.locator('.topbar-mobile-toggle');
      await launcher.press('Enter');
      const nav = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
      const close = nav.getByRole('button', { name: 'إغلاق القائمة', exact: true });
      const tour = nav.getByRole('button', { name: 'إعادة عرض الجولة', exact: true });
      await expect(close).toBeFocused();
      expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
      const group = nav.getByRole('radiogroup', { name: 'السمة' });
      const checked = group.getByRole('radio', { checked: true });
      await expect(checked).toHaveCount(1);
      await expect(checked).toHaveAttribute('data-theme-value', theme);

      const readMarkers = () => group.getByRole('radio').evaluateAll((buttons) => buttons.map((button) => {
        const marker = getComputedStyle(button, '::after');
        return {
          checked: button.getAttribute('aria-checked') === 'true',
          marked: marker.content !== 'none' && marker.borderBlockEndStyle === 'solid'
            && Number.parseFloat(marker.borderBlockEndWidth) >= 2,
        };
      }));
      expect(await readMarkers()).toEqual(theme === 'light'
        ? [{ checked: true, marked: true }, { checked: false, marked: false }, { checked: false, marked: false }]
        : [{ checked: false, marked: false }, { checked: true, marked: true }, { checked: false, marked: false }]);

      // Enter the group backwards from the natural final focus stop. This
      // must show both the checked marker and the independent outer ring.
      await page.keyboard.press('Shift+Tab');
      await expect(tour).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(checked).toBeFocused();
      await expect(checked).toHaveCSS('outline-style', 'solid');
      await expect(checked).toHaveCSS('outline-width', '3px');
      expect((await readMarkers()).filter((option) => option.marked)).toEqual([{ checked: true, marked: true }]);
    });
  });
}
