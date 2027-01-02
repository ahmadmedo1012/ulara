import { test, expect } from './fixtures/e2e';

/* Dev serves color-mix() as color(srgb …), a production build as rgba(…). */
const black = (alpha: string) => new RegExp(`^(color\\(srgb 0 0 0 / ${alpha}\\)|rgba\\(0, 0, 0, ${alpha}\\))$`);

/* A dialog backdrop must dim the night page, never wash it with light ink. */
for (const width of [1440, 390]) {
  test.describe(`dark ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', themeSeed: 'dark', colorScheme: 'dark', reducedMotion: 'reduce', viewport: { width, height: 900 } });
    test('the dialog backdrop and all three veil tokens are black', async ({ page }) => {
      await page.goto('/admin/faculties');
      await page.getByRole('button', { name: /إضافة كلّيّة/ }).first().click();
      await expect(page.locator('.modal-overlay')).toHaveCSS('background-color', black('0\\.62'));
      const veils = await page.evaluate(() => ['', '-deep', '-max'].map((step) => {
        const probe = document.body.appendChild(document.createElement('div'));
        probe.style.backgroundColor = `var(--overlay-veil${step})`;
        const colour = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return colour;
      }));
      for (const [step, alpha] of ['0\\.62', '0\\.65', '0\\.66'].entries()) expect(veils[step]).toMatch(black(alpha));
    });
  });
}
