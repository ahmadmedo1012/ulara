import { expect, test } from './fixtures/e2e';

const term = 'استعلام اختبار الإغلاق';

for (const seat of [
  { width: 390, failure: false },
  { width: 1440, failure: false },
  { width: 1440, failure: true },
]) {
  test.describe(`${seat.width}px ${seat.failure ? 'retry' : 'empty'} search dismissal`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width: seat.width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('Escape closes search with a usable focus target', async ({ page }, info) => {
      await page.route('**/api/v1/search/global?*', route => route.fulfill(seat.failure
        ? { status: 503, json: { message: 'Fixture unavailable' } }
        : { json: { data: { courses: [], lectures: [], papers: [], tracks: [] } } }));
      await page.goto('/student/dashboard');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const mobile = seat.width === 390;
      const surface = mobile ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
      const input = surface.getByRole('combobox');
      if (mobile) {
        // Start from the visible launcher so the overlay has a return target.
        await page.getByRole('banner').getByRole('button', { name: 'البحث والأوامر', exact: true }).focus();
        await page.keyboard.press('Enter');
      } else {
        await page.keyboard.press('/');
      }
      await expect(input).toBeFocused();
      await page.keyboard.insertText(term);
      if (mobile) {
        await expect(surface.locator('.search-empty-title')).toBeVisible();
      } else {
        const recovery = surface.getByRole('button', { name: seat.failure ? 'إعادة المحاولة' : 'هندسة', exact: true });
        await expect(recovery).toBeVisible();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await expect(recovery).toBeFocused();
      }
      await page.keyboard.press('Escape');
      await page.screenshot({ path: info.outputPath('after-escape.png'), animations: 'disabled' });
      console.log('SEARCH_RECOVERY_ESCAPE ' + JSON.stringify(await page.evaluate(() => ({ width: innerWidth, focus: document.activeElement?.outerHTML.slice(0, 140), expanded: document.querySelector('.global-search input')?.getAttribute('aria-expanded') }))));
      if (mobile) {
        await expect(surface).toBeHidden();
        await expect(page.getByRole('banner').getByRole('button', { name: 'البحث والأوامر', exact: true })).toBeFocused();
      } else {
        await expect(input).toHaveAttribute('aria-expanded', 'false', { timeout: 2000 });
        await expect(input).toBeFocused();
        await expect(input).toHaveValue('');
      }
      await expect(page).toHaveURL(/\/student\/dashboard$/);
    });
  });
}
