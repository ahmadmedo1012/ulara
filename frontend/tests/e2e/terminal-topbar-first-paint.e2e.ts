import { test, expect } from './fixtures/e2e';

for (const theme of ['light', 'dark'] as const) {
  test.describe(`Owner topbar first paint (${theme})`, () => {
    test.use({ e2eRole: 'OWNER', themeSeed: theme, viewport: { width: 390, height: 844 } });

    test('the account initials stay opaque from mount through hover and menu use', async ({ page }) => {
      await page.addInitScript(() => {
        const firstFrames: { opacity: string; transform: string }[] = [];
        Object.defineProperty(window, 'ularaTestTopbarFirstFrames', { value: firstFrames });
        function readFrame() {
          const bar = document.querySelector('.topbar');
          if (bar?.querySelector('.topbar-user-trigger .avatar')) {
            const css = getComputedStyle(bar);
            firstFrames.push({ opacity: css.opacity, transform: css.transform });
          }
          if (firstFrames.length < 12) requestAnimationFrame(readFrame);
        }
        requestAnimationFrame(readFrame);
      });
      await page.goto('/owner/feedback', { waitUntil: 'domcontentloaded' });
      const bar = page.locator('header.topbar');
      const user = bar.getByRole('button', { name: /ملف المستخدم/ });
      const initials = user.locator('.avatar');
      await expect(initials).toBeVisible();
      const firstFrames = await page.waitForFunction(() => {
        const frames = (window as unknown as {
          ularaTestTopbarFirstFrames: { opacity: string; transform: string }[];
        }).ularaTestTopbarFirstFrames;
        return frames.length === 12 ? frames : null;
      });
      expect(await firstFrames.jsonValue()).toEqual(Array.from({ length: 12 }, () => ({ opacity: '1', transform: 'none' })));
      await firstFrames.dispose();

      const expectOpaque = async () => {
        await expect(bar).toHaveCSS('opacity', '1');
        await expect(initials).toHaveCSS('opacity', '1');
        await expect(initials).toHaveCSS('color', theme === 'light' ? 'rgb(5, 36, 36)' : 'rgb(255, 255, 255)');
        await expect(initials).toHaveCSS('background-color', theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(16, 47, 47)');
      };
      await expectOpaque();
      await user.hover();
      await expectOpaque();
      await user.click();
      await expect(page.getByRole('menu', { name: 'قائمة حساب المستخدم' })).toBeVisible();
      await expectOpaque();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menu', { name: 'قائمة حساب المستخدم' })).toBeHidden();
      await expect(user).toBeFocused();
      await expectOpaque();
    });
  });
}
