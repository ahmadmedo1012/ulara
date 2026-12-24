import { expect, test } from './fixtures/e2e';

const dashboard = '/student/dashboard';
const schedule = '/student/schedule';
const courses = '/student/courses';
const oldTerm = 'استعلام اختبار محفوظ';
const newTerm = 'استعلام اختبار جديد';
const oldResult = 'مقرر من البحث السابق';
const newResult = 'مقرر من البحث الجديد';

for (const width of [390, 1440]) {
  test.describe(`${width}px search and route history`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('Back does not carry active search results to the previous route', async ({ page }, info) => {
      await page.route('**/api/v1/search/global?*', async route => {
        const query = new URL(route.request().url()).searchParams.get('q');
        const title = query === oldTerm ? oldResult : query === newTerm ? newResult : null;
        await route.fulfill({ json: { data: {
          courses: title ? [{ id: 'history-fixture', title, subtitle: '', href: courses }] : [],
          lectures: [], papers: [], tracks: [],
        } } });
      });
      await page.goto(dashboard);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (width === 390) await page.getByRole('banner').locator('.topbar-mobile-toggle').click();
      await page.locator('#app-primary-navigation').locator(`a[href="${schedule}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${schedule}$`));
      await expect(page.locator('#main-content').getByRole('heading', { name: 'الجدول الدراسي', exact: true })).toBeVisible();
      const returnedDashboard = page.locator('#main-content').getByRole('heading', { name: 'لوحة التحكم', exact: true });
      const banner = page.getByRole('banner');
      const launcher = banner.getByRole('button', { name: 'البحث والأوامر', exact: true });
      const search = width === 390 ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : banner.locator('.global-search');
      const input = search.getByRole('combobox');
      if (width === 390) await launcher.click();
      else await page.keyboard.press('/');
      await expect(input).toBeFocused();
      await page.keyboard.insertText(oldTerm);
      await expect(search.getByRole('option', { name: oldResult, exact: true })).toBeVisible();
      await page.screenshot({ path: info.outputPath('before-back.png'), animations: 'disabled' });
      await page.goBack();
      if (width === 390) {
        // The blocking palette still spends its own Back entry first.
        await expect(search).toBeHidden();
        await expect(page).toHaveURL(new RegExp(`${schedule}$`));
        await expect(launcher).toBeFocused();
        await page.goBack();
        await expect(page).toHaveURL(new RegExp(`${dashboard}$`));
        await expect(returnedDashboard).toBeVisible();
        await page.screenshot({ path: info.outputPath('after-back.png'), animations: 'disabled' });
        return;
      }
      await expect(page).toHaveURL(new RegExp(`${dashboard}$`));
      await expect(returnedDashboard).toBeVisible();
      const oldOption = search.getByRole('option', { name: oldResult, exact: true });
      const state = {
        expanded: await input.getAttribute('aria-expanded'),
        oldOption: await oldOption.isVisible(),
        value: await input.inputValue(),
      };
      await page.screenshot({ path: info.outputPath('after-back.png'), animations: 'disabled' });
      await page.keyboard.press('Enter');
      console.log('SEARCH_ROUTE_BACK ' + JSON.stringify({ ...state, pathAfterEnter: new URL(page.url()).pathname }));
      expect(state).toEqual({ expanded: 'false', oldOption: false, value: '' });
      await expect(page).toHaveURL(new RegExp(`${dashboard}$`));
      await expect(input).toBeFocused();
      await page.keyboard.insertText(newTerm);
      await expect(search.getByRole('option', { name: newResult, exact: true })).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`${courses}$`));
    });
  });
}
