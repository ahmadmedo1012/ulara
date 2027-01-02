import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', colorScheme: 'dark', reducedMotion: 'reduce' });

test('the unfilled rail of the completeness meter shows on the night band', async ({ page }) => {
  await page.goto('/student/profile');
  await expect(page.locator('.r305p-hero-meter .progress-track'))
    // Dev serves color-mix() as color(srgb …), a production build as rgba(…).
    .toHaveCSS('background-color', /^(color\(srgb 1 1 1 \/ 0\.28\)|rgba\(255, 255, 255, 0\.28\))$/);
});
