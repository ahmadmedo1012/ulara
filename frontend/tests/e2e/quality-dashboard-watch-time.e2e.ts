import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT } from './fixtures/api-fixtures';

const label = 'نسبة مدة الفيديو المُشاهَدة';

for (const width of [390, 1440]) {
  for (const watchTime of [71.4, 0]) {
    test.describe(`${width}px: watch time ${watchTime}`, () => {
      test.use({
        e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
        apiOverrides: [{ method: 'GET', path: '/quality/engagement', json: { data: {
          ...QUALITY_ENGAGEMENT,
          // The response reports duration-weighted watch time, not 1/2
          // lectures or 1/4 watch records completed. Its zero can mean
          // missing total duration even if the record count is nonzero.
          videos: { completionRate: watchTime, totalEvents: 4, totalLectures: 2, completedLectures: 1 },
        } } }],
      });

      test('shows watch-time share only when the API establishes elapsed duration', async ({ page }, testInfo) => {
        await page.goto('/quality/dashboard');
        await page.locator('summary').getByText('تفصيل المؤشرات', { exact: true }).click();
        const ledger = page.locator('.qlt-kpi-ledger');
        await expect(ledger.getByRole('progressbar', { name: 'معدل الحضور التراكمي', exact: true })).toBeVisible();
        await expect(ledger.getByRole('progressbar', { name: 'معدل إكمال المحاضرات', exact: true })).toHaveCount(0, { timeout: 4000 });
        const watch = ledger.getByRole('progressbar', { name: label, exact: true });
        if (watchTime > 0) {
          await expect(watch).toHaveAttribute('aria-valuenow', String(watchTime));
        } else {
          await expect(watch).toHaveCount(0);
          await expect(ledger.locator('.progress').filter({ hasText: label })).toContainText('غير متاح');
        }
        await ledger.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath(`quality-dashboard-watch-time-${width}-${watchTime}.png`) });
      });
    });
  }
}
