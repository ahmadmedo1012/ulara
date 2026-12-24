import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT } from './fixtures/api-fixtures';

const watchTime = 'نسبة مدة الفيديو المُشاهَدة';
const completedRecords = 'نسبة سجلات المشاهدة المكتملة';

for (const width of [390, 1440]) {
  for (const scenario of [
    { name: 'multiple students per lecture', completed: 4, total: 8, watchTime: 62.5, recordsRate: 50, hint: '4 سجلات مشاهدة مكتملة' },
    { name: 'ambiguous watch time zero and measured record zero', completed: 0, total: 8, watchTime: 0, recordsRate: 0, hint: '0 سجلّ مشاهدة مكتمل' },
    { name: 'no watch records', completed: 0, total: 0, watchTime: 0, recordsRate: null, hint: 'لا سجلات مشاهدة' },
    { name: 'unknown watch record total', completed: 0, total: undefined, watchTime: 0, recordsRate: null, hint: 'عدد سجلات المشاهدة غير متاح' },
  ]) {
    test.describe(`${width}px: ${scenario.name}`, () => {
      test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
        apiOverrides: [{ method: 'GET', path: '/quality/engagement', json: { data: {
          ...QUALITY_ENGAGEMENT,
          // Two lectures can have eight student-lecture records because
          // different students can watch the same lecture.
          videos: { totalLectures: 2, totalEvents: scenario.total, completedLectures: scenario.completed, completionRate: scenario.watchTime },
        } } }],
      });

      test('uses watch time and completed viewing records as separate measures', async ({ page }) => {
        await page.goto('/quality/engagement');
        const kpi = page.getByRole('link', { name: new RegExp(watchTime) });
        await expect(kpi).toContainText(scenario.hint);
        await expect(kpi).toHaveAttribute('href', '/quality/courses?metric=completion');
        const watchBar = page.getByRole('progressbar', { name: watchTime, exact: true });
        const recordsBar = page.getByRole('progressbar', { name: completedRecords, exact: true });
        if (scenario.watchTime === 0) {
          await expect(kpi.locator('.sg-kpi-value')).toHaveText('—');
          await expect(watchBar).toHaveCount(0);
          await expect(page.locator('.progress').filter({ hasText: watchTime })).toContainText('غير متاح');
        } else {
          await expect(kpi.locator('.sg-kpi-value')).toContainText(String(Math.round(scenario.watchTime)));
          await expect(watchBar).toHaveAttribute('aria-valuenow', String(scenario.watchTime));
        }
        if (scenario.recordsRate === null) {
          await expect(recordsBar).toHaveCount(0);
          await expect(page.locator('.progress').filter({ hasText: completedRecords })).toContainText('غير متاح');
        } else {
          await expect(recordsBar).toHaveAttribute('aria-valuenow', String(scenario.recordsRate));
        }
        await expect(page.getByText('نسبة المحاضرات المكتملة', { exact: true })).toHaveCount(0);
      });
    });
  }
}
