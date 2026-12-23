import { expect, test } from './fixtures/e2e';

for (const viewport of [{ width: 740, height: 320 }, { width: 1440, height: 844 }]) {
  test.describe(`app shell skip link at ${viewport.width}×${viewport.height}`, () => {
    test.use({ e2eRole: 'STUDENT', viewport, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('native Enter and next Tab bypass the repeated banner', async ({ page }, info) => {
      await page.goto('/student/dashboard');
      const main = page.getByRole('main');
      const content = main.getByRole('region', { name: 'المحتوى الرئيسي', exact: true });
      await expect(content.locator('h1.pf-page-title')).toBeVisible();
      expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([viewport.width, viewport.height]);

      await page.keyboard.press('Tab');
      await expect(page.locator('a.skip-link')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => location.hash)).not.toBe('');
      const landing = await page.evaluate(() => document.activeElement?.id);
      await expect(main).toHaveAttribute('id', 'main');
      await page.screenshot({ path: info.outputPath('after-enter.png'), animations: 'disabled' });

      await page.keyboard.press('Tab');
      const next = await page.evaluate(() => {
        const active = document.activeElement;
        return {
          seat: active?.getAttribute('aria-label') || active?.textContent?.trim().slice(0, 100),
          inBanner: Boolean(active?.closest('[role="banner"]')),
          inPage: Boolean(active?.closest('.content-inner')),
        };
      });
      console.log('SHELL_SKIP ' + JSON.stringify({ viewport, landing, next }));
      await page.screenshot({ path: info.outputPath('after-tab.png'), animations: 'disabled' });
      expect(next, 'first Tab must reach an interactive control in the page, not the banner').toMatchObject({ inBanner: false, inPage: true });
      expect(landing, 'native fragment activation must focus the main content region').toBe('main-content');
    });
  });
}
