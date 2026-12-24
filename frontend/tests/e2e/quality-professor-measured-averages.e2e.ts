import { test, expect } from './fixtures/e2e';
import { QUALITY_PROFESSORS } from './fixtures/api-fixtures';

const seed = QUALITY_PROFESSORS.data[0]!;
const measuredMix = [
  { firstName: 'ليلى', lastName: 'الفيتوري', satisfaction: 4.8, satisfactionEstimated: false, responseHours: 24, responseHoursEstimated: true, compliance: 92 },
  { firstName: 'مريم', lastName: 'الطاهر', satisfaction: 3.6, satisfactionEstimated: true, responseHours: 2, responseHoursEstimated: false, compliance: 41 },
  { firstName: 'هدى', lastName: 'سالم', satisfaction: 4, satisfactionEstimated: false, responseHours: 8, responseHoursEstimated: false, compliance: 90 },
  { firstName: 'أمل', lastName: 'علي', satisfaction: 3.5, satisfactionEstimated: undefined, responseHours: 15, responseHoursEstimated: undefined, compliance: 80 },
];

for (const width of [390, 1440]) {
  for (const mixed of [false, true]) {
    const data = measuredMix.map((teacher, index) => ({
      ...seed, ...teacher, id: `professor-measurement-${index}`,
      ...(mixed ? {} : { satisfactionEstimated: true, responseHoursEstimated: true }),
    }));

    test.describe(`${width}px ${mixed ? 'mixed evidence' : 'all estimated'}`, () => {
      test.use({
        e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
        apiOverrides: [{ method: 'GET', path: '/quality/professors', json: { data, meta: { total: data.length } } }],
      });

      test('averages only independently verified measures without changing roster values or follow-up', async ({ page }, testInfo) => {
        await page.goto('/quality/professors');
        const heading = page.getByRole('heading', { name: 'تقييم الأساتذة', exact: true });
        await expect(heading).toBeVisible();
        const kpis = page.getByRole('group', { name: 'مؤشرات', exact: true });
        const kpiValue = (label: string) => kpis.locator('.sg-kpi').filter({ hasText: label }).locator('.sg-kpi-value');
        const sat = kpiValue('متوسط رضا الطلاب');
        const response = kpiValue('متوسط الاستجابة');
        const followUp = kpiValue('بحاجة لمتابعة');
        await expect(followUp).toHaveText('1');

        const rows = page.locator('.tbl-stack tbody tr');
        await expect(rows).toHaveCount(data.length);
        for (const teacher of data) {
          const row = rows.filter({ hasText: `${teacher.firstName} ${teacher.lastName}` });
          const satCell = row.locator('td[data-label="رضا الطلاب"]');
          const responseCell = row.locator('td[data-label="زمن الاستجابة"]');
          await expect(satCell).toContainText(String(teacher.satisfaction));
          await expect(satCell.locator('.qlt-row-estimate')).toHaveCount(teacher.satisfactionEstimated ? 1 : 0);
          await expect(responseCell.locator('.qlt-row-estimate')).toHaveCount(teacher.responseHoursEstimated ? 1 : 0);
          await expect(row.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(teacher.compliance));
        }
        await expect(rows.filter({ hasText: 'ليلى الفيتوري' }).locator('td[data-label="زمن الاستجابة"]')).toContainText('24');
        await page.screenshot({ animations: 'disabled', path: testInfo.outputPath(`professors-${width}-${mixed ? 'mixed' : 'estimated'}.png`) });

        const followUpFilter = page.getByRole('button', { name: /بحاجة لمتابعة/ });
        await followUpFilter.click();
        await expect(followUpFilter).toHaveAttribute('aria-pressed', 'true');
        await expect(rows).toHaveCount(1);
        await expect(rows.first()).toContainText('مريم الطاهر');
        await expect(followUp).toHaveText('1');
        await expect.soft(sat).toHaveText(mixed ? '4.4' : '—', { timeout: 3000 });
        await expect.soft(response).toHaveText(mixed ? '5 س' : '—', { timeout: 3000 });
        await expect.soft(page.getByText(/تعتمد المتوسطات على القيم المقاسة فقط/)).toBeVisible({ timeout: 2000 });
      });
    });
  }
}
