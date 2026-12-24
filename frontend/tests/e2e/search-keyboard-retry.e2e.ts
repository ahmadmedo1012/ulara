import { expect, test } from './fixtures/e2e';

for (const width of [390, 1440]) {
  test.describe(`${width}px search recovery`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('keyboard users can retry and keep focus for the returned result', async ({ page }, info) => {
      const title = 'نتيجة البحث التجريبية';
      let attempts = 0;
      await page.route('**/api/v1/search/global?*', async route => {
        attempts += 1;
        if (attempts === 1) {
          await route.fulfill({ status: 429, json: { error: { message: 'Fixture rate limit' } } });
          return;
        }
        await route.fulfill({ json: { data: {
          courses: [{ id: 'fake-keyboard-retry', title, subtitle: '', iconEmoji: null, themeColor: null, href: '/student/schedule' }],
          lectures: [], papers: [], tracks: [],
        } } });
      });
      await page.goto('/student/dashboard');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const surface = width === 390 ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
      const input = surface.getByRole('combobox');
      const retry = surface.getByRole('button', { name: 'إعادة المحاولة', exact: true });
      await page.keyboard.press(width === 390 ? 'Control+k' : '/');
      await expect(input).toBeFocused();
      await page.keyboard.insertText('تجربة مفاتيح');
      await expect(retry).toBeVisible();
      for (let i = 0; i < (width === 390 ? 1 : 2); i += 1) await page.keyboard.press('Tab');
      const focus = () => page.evaluate(() => ({ className: document.activeElement?.className, label: document.activeElement?.getAttribute('aria-label'), tag: document.activeElement?.tagName }));
      console.log('RETRY_TAB ' + JSON.stringify({ width, attempts, retryVisible: await retry.isVisible(), focus: await focus() }));
      await page.screenshot({ path: info.outputPath('after-tab.png'), animations: 'disabled' });
      await expect(retry).toBeFocused();
      if (width === 1440) {
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: 'القائمة الكاملة', exact: true })).toBeFocused();
        await expect(retry).toBeHidden();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(input).toBeFocused();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await expect(retry).toBeFocused();
      }
      await page.keyboard.press('Enter');
      await expect(surface.getByRole('option', { name: new RegExp(title) })).toBeVisible();
      console.log('RETRY_RESULT ' + JSON.stringify({ width, attempts, focus: await focus() }));
      await page.screenshot({ path: info.outputPath('after-retry.png'), animations: 'disabled' });
      expect(attempts).toBe(2);
      await expect(input).toBeFocused();
      if (width === 1440) {
        await page.keyboard.press('Tab');
        await expect(surface.getByRole('button', { name: 'مسح', exact: true })).toBeFocused();
        await expect(input).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('Shift+Tab');
        await expect(input).toBeFocused();
        await expect(input).toHaveAttribute('aria-expanded', 'true');
      }
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/student\/schedule$/);
    });
  });
}
