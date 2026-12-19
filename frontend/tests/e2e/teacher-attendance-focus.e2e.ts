import { test, expect } from './fixtures/e2e';

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 390, 430]) {
    test.describe(`roll-call keyboard focus / ${theme} ${width}px`, () => {
      test.use({
        e2eRole: 'TEACHER', themeSeed: theme, colorScheme: theme,
        viewport: { width, height: 844 }, reducedMotion: 'reduce',
      });

      test('Tab reveals the focused status without toggling it', async ({ page }) => {
        await page.goto('/teacher/attendance');
        const statuses = page.getByRole('group', { name: 'حضور أحمد الزاوي' });
        const present = statuses.getByRole('button', { name: 'حاضر' });
        const late = statuses.getByRole('button', { name: 'متأخّر' });
        await present.scrollIntoViewIfNeeded();
        await present.focus();
        await page.keyboard.press('Tab');
        await expect(late).toBeFocused();
        await expect(late).toHaveAttribute('aria-pressed', 'false');
        await expect(present).toHaveAttribute('aria-pressed', 'true');
        await expect(late).toHaveCSS('outline-style', 'solid');
        await expect(late).toHaveCSS('outline-width', '2px');
        await expect(late).toBeInViewport();
        if (process.env.C2_STAFF_SHOTS && width === 360) {
          await page.screenshot({ path: `${process.env.C2_STAFF_SHOTS}/c2-attendance-${theme}-fixed.png`, animations: 'disabled' });
        }
        await page.keyboard.press('Space');
        await expect(late).toHaveAttribute('aria-pressed', 'true');
        await expect(late).toBeFocused();
        await expect(late).toHaveCSS('outline-style', 'solid');
      });
    });
  }
}
