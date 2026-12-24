import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT } from './fixtures/api-fixtures';

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    const values = [8, 9, 10, 11, 12, 13, 14];
    test.use({
      e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
      apiOverrides: [{ method: 'GET', path: '/quality/engagement', json: { data: {
        ...QUALITY_ENGAGEMENT, totalStudents: 38, weeklyActive: values, weeklyActiveEstimated: true,
      } } }],
    });

    test('reports ordered non-duplicated student counts, not weekday session counts', async ({ page }, testInfo) => {
      await page.goto('/quality/dashboard');
      const panel = page.locator('details').filter({ has: page.locator('summary').getByText('النشاط الأسبوعي', { exact: true }) });
      await panel.locator('summary').click();
      await expect(panel.locator('canvas')).toBeVisible();
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`quality-dashboard-weekly-activity-units-${width}.png`) });
      await expect(panel.getByRole('img')).toHaveAccessibleName(/الطلاب النشطين يوميًا دون تكرار.*يتضمّن تقديرات/, { timeout: 3000 });
      await expect(panel.getByText('يتضمّن تقديرات', { exact: true })).toBeVisible();
      await expect(panel.locator('tbody tr').locator('th, td')).toHaveText(values.flatMap((value, i) => [String(i + 1), String(value)]));
    });
  });
}
