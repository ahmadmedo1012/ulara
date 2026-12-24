import { test, expect } from './fixtures/e2e';
import { OWNER_STATS } from './fixtures/api-fixtures';

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({
      e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
      apiOverrides: [{ method: 'GET', path: '/owner/stats', json: { data: {
        ...OWNER_STATS, totalUsers: 3, students: 0, teachers: 0, admins: 0, quality: 0, owners: 3,
      } } }],
    });

    test('a new platform with only owners includes them in its user distribution', async ({ page }, testInfo) => {
      await page.goto('/owner/dashboard');
      const total = page.locator('.pf-stat').filter({ has: page.getByText('إجمالي المستخدمين', { exact: true }) });
      await expect(total.getByText('3', { exact: true })).toBeVisible();
      const frame = page.locator('.owner-chart-container');
      await expect(frame.locator('canvas')).toBeVisible();
      await frame.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`owner-dashboard-role-distribution-${width}.png`) });
      await expect(frame.locator('[data-chart-summary]')).toHaveText('مالكو المنصّة', { timeout: 3000 });
      await expect(frame.locator('canvas')).toHaveAccessibleName(/مالكو المنصّة/);
    });
  });
}
