import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT, QUALITY_OVERVIEW } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

for (const width of [390, 1440]) {
  for (const scenario of [
    { name: 'mixed', present: 25, excused: 75 },
    { name: 'dominant excused', present: 0, excused: 100 },
    { name: 'no records', present: 0, excused: 0 },
  ]) {
    test.describe(`${width}px: ${scenario.name}`, () => {
      const total = scenario.present + scenario.excused;
      const presentRate = total > 0 ? (scenario.present / total) * 100 : 0;
      test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 } });

      test('the distribution accounts for excused records without changing the attendance KPI', async ({ page }) => {
        await installStatefulApi(page, [
          { method: 'GET', pattern: '**/api/v1/quality/overview', fulfill: ({ route }) => route.fulfill({ json: { data: {
            ...QUALITY_OVERVIEW, attendance: { PRESENT: scenario.present, EXCUSED: scenario.excused },
          } } }) },
          { method: 'GET', pattern: '**/api/v1/quality/engagement', fulfill: ({ route }) => route.fulfill({ json: { data: {
            ...QUALITY_ENGAGEMENT, attendance: { presentRate, lateRate: 0, absentRate: 0, total },
          } } }) },
        ]);
        await page.goto('/quality/dashboard');
        const kpi = page.locator('.sg-kpi').filter({ hasText: 'معدل الحضور' });
        await expect(kpi.locator('.sg-kpi-value')).toHaveText(total > 0 ? `${presentRate}٪` : '—');
        await expect(kpi).toContainText(total > 0 ? '100 حالة حضور' : 'لا سجلات حضور');
        await page.locator('summary').getByText('توزيع الحضور', { exact: true }).click();
        const table = page.getByRole('table', { name: 'توزيع الحضور', exact: true });
        if (scenario.name === 'mixed') {
          await expect(page.getByRole('img', { name: /توزيع الحضور:.*بعذر 75/ }).locator('canvas')).toBeVisible();
          await expect(table.locator('tbody tr')).toHaveCount(4);
          await expect(table.getByRole('row').filter({ hasText: 'بعذر' }).getByRole('cell')).toHaveText(['بعذر', '75', '75٪']);
          await expect(table.getByRole('row').filter({ hasText: 'حضور' }).getByRole('cell')).toHaveText(['حضور', '25', '25٪']);
        } else {
          await expect(table).toHaveCount(0);
          if (total > 0) {
            await expect(page.getByRole('progressbar', { name: 'بعذر', exact: true })).toHaveAttribute('aria-valuenow', '100');
          } else {
            await expect(page.getByText('لا توجد سجلات حضور لعرض توزيعها.', { exact: true })).toBeVisible();
          }
        }
      });
    });
  }
}
