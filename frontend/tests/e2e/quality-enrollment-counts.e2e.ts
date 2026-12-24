import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT } from './fixtures/api-fixtures';

const records = 'عدد سجلات التسجيل';
const students = 'عدد الطلاب';

for (const { width, enrollments, totalStudents, expected } of [
  { width: 390, enrollments: 5231, totalStudents: 1042, expected: ['5,231', '1,042'] },
  { width: 1440, enrollments: 5231, totalStudents: 1042, expected: ['5,231', '1,042'] },
  { width: 390, enrollments: 0, totalStudents: 0, expected: ['0', '0'] },
] as const) {
  const counts = [[records, expected[0]], [students, expected[1]]] as const;
  test.describe(`${width}px: ${enrollments} enrollment records`, () => {
    test.use({
      e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
      apiOverrides: [{ method: 'GET', path: '/quality/engagement', json: { data: {
        ...QUALITY_ENGAGEMENT, enrollments, totalStudents,
      } } }],
    });

    test('engagement shows two named counts rather than a registration percentage', async ({ page }, testInfo) => {
      await page.goto('/quality/engagement');
      const band = page.getByRole('group', { name: 'مؤشرات', exact: true });
      await expect(band).toBeVisible();
      await expect(band.getByText('معدل التسجيل', { exact: true })).toHaveCount(0, { timeout: 5000 });
      for (const [label, count] of counts) {
        const cell = band.locator('.sg-kpi').filter({ has: page.getByText(label, { exact: true }) });
        await expect(cell.locator('.sg-kpi-value')).toHaveText(count);
      }
      await band.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`engagement-enrollment-${width}-${enrollments}.png`) });
    });

    test('dashboard shows the same counts without a registration progressbar', async ({ page }, testInfo) => {
      await page.goto('/quality/dashboard');
      await page.locator('summary').getByText('تفصيل المؤشرات', { exact: true }).click();
      await expect(page.getByRole('progressbar', { name: 'معدل تسجيل الطلاب في المقرّرات', exact: true })).toHaveCount(0, { timeout: 5000 });
      const values = page.locator('.qlt-kpi-ledger dl');
      for (const [label, count] of counts) {
        const row = values.locator('div').filter({ has: page.getByText(label, { exact: true }) });
        await expect(row.getByRole('definition')).toHaveText(count);
      }
      await values.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`dashboard-enrollment-${width}-${enrollments}.png`) });
    });
  });
}
