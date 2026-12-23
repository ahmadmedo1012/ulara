import { test, expect } from './fixtures/e2e';

for (const theme of ['light', 'dark'] as const) {
  test.describe(`P11 narrow login, ${theme}`, () => {
    test.use({ themeSeed: theme, viewport: { width: 320, height: 740 }, reducedMotion: 'reduce' });

    test('shows the whole identifier hint while keeping the full label and Latin input', async ({ page }) => {
      await page.goto('/auth');
      const field = page.getByRole('textbox', { name: 'البريد الإلكتروني أو رقم القيد', exact: true });
      await expect(field).toBeVisible();
      await expect(field).toHaveAttribute('dir', 'ltr');
      await expect(field).toHaveAttribute('autocomplete', 'username');
      await expect(field).toHaveAttribute('inputmode', 'email');

      // The control clips a single-line placeholder if its shaped run is
      // wider than the content box. Measure after the real fonts load.
      const { required, available } = await field.evaluate(async (input: HTMLInputElement) => {
        await document.fonts.ready;
        const style = getComputedStyle(input);
        const placeholder = getComputedStyle(input, '::placeholder');
        const ctx = document.createElement('canvas').getContext('2d')!;
        ctx.font = `${placeholder.fontStyle} ${placeholder.fontWeight} ${placeholder.fontSize} ${placeholder.fontFamily}`;
        ctx.direction = 'rtl';
        return {
          required: ctx.measureText(input.placeholder).width,
          available: input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        };
      });
      expect(required, 'identifier hint fits inside the input').toBeLessThanOrEqual(available);
      await field.fill('2024-CS-1234');
      await expect(field).toHaveValue('2024-CS-1234');
    });
  });
}
