import { expect, test } from './fixtures/e2e';

const unmatched = 'عبارة تجريبية بلا نتيجة';
const suggested = 'برمجة';
const result = 'مقرر البرمجة التجريبي';

for (const width of [390, 1440]) {
  test.describe(`${width}px empty search recovery`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('keyboard recovery from an empty search keeps a usable search target', async ({ page }, info) => {
      const queries: string[] = [];
      await page.route('**/api/v1/search/global?*', async route => {
        const q = new URL(route.request().url()).searchParams.get('q') ?? '';
        queries.push(q);
        await route.fulfill({ json: { data: {
          courses: q === suggested ? [{ id: 'empty-recovery-result', title: result, subtitle: '', href: '/student/schedule', iconEmoji: null, themeColor: null }] : [],
          lectures: [], papers: [], tracks: [],
        } } });
      });
      await page.goto('/student/dashboard');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const surface = width === 390 ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
      const input = surface.getByRole('combobox');
      const suggestion = surface.getByRole('button', { name: suggested, exact: true });
      await page.keyboard.press(width === 390 ? 'Control+k' : '/');
      await expect(input).toBeFocused();
      await page.keyboard.insertText(unmatched);
      await expect(surface.locator('.search-empty-title')).toContainText(unmatched);
      if (width === 1440) {
        await expect(suggestion).toBeVisible();
        await page.keyboard.press('Tab'); // Clear
        await page.keyboard.press('Tab'); // First suggestion
        const state = await page.evaluate(() => ({ focusLabel: document.activeElement?.getAttribute('aria-label'), focusClass: document.activeElement?.className }));
        console.log('EMPTY_SEARCH_TAB ' + JSON.stringify({ width, suggestionVisible: await suggestion.isVisible(), ...state }));
        await page.screenshot({ path: info.outputPath('after-tab.png'), animations: 'disabled' });
        await expect(surface.getByRole('button', { name: 'هندسة', exact: true })).toBeFocused();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await expect(suggestion).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(surface.getByRole('button', { name: 'كلية علوم الحاسوب', exact: true })).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: 'القائمة الكاملة', exact: true })).toBeFocused();
        await expect(suggestion).toBeHidden();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(input).toBeFocused();
        for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
        await expect(suggestion).toBeFocused();
        await page.keyboard.press('Enter');
      } else {
        await expect(suggestion).toHaveCount(0);
        await expect(input).toBeFocused();
        await page.keyboard.press('Control+a');
        await page.keyboard.insertText(suggested);
      }
      await expect(input).toHaveValue(suggested);
      await expect(surface.getByRole('option', { name: result, exact: true })).toBeVisible();
      await expect(input).toBeFocused();
      await page.screenshot({ path: info.outputPath('settled.png'), animations: 'disabled' });
      expect(queries).toEqual([unmatched, suggested]);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/student\/schedule$/);
    });
  });
}
