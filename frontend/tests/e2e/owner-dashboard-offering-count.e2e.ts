import { test, expect } from './fixtures/e2e';
import { OWNER_STATS } from './fixtures/api-fixtures';

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({
      e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
      apiOverrides: [{ method: 'GET', path: '/owner/stats', json: { data: {
        ...OWNER_STATS, totalCourses: 8, totalOfferings: 17,
      } } }],
    });

    test('the dashboard identifies the unfiltered offering total without calling it active', async ({ page }, testInfo) => {
      await page.goto('/owner/dashboard');
      const courses = page.locator('.pf-stat').filter({ has: page.getByText('المقرّرات الدراسية', { exact: true }) });
      await expect(courses.getByText('8', { exact: true })).toBeVisible();
      await expect(courses).toContainText('17');
      await courses.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`owner-dashboard-offering-count-${width}.png`) });
      await expect(courses).not.toContainText('فاعلة', { timeout: 3000 });
      await expect(courses).toContainText('17 شعبة دراسية إجمالًا');
    });
  });
}
