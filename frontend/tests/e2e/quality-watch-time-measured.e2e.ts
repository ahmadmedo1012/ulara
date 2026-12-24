import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT } from './fixtures/api-fixtures';

const label = 'نسبة مدة الفيديو المُشاهَدة';
const completedRecords = 'نسبة سجلات المشاهدة المكتملة';

for (const width of [390, 1440]) {
  for (const measured of [true, false]) {
    test.describe(`${width}px, ${measured ? 'measured' : 'unavailable'} watch time`, () => {
      test.use({
        e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
        apiOverrides: [{ method: 'GET', path: '/quality/engagement', json: { data: {
          ...QUALITY_ENGAGEMENT,
          videos: {
            totalLectures: 2, totalEvents: 4, completedLectures: 0,
            completionRate: 0, watchTimeMeasured: measured,
          },
        } } }],
      });

      test('distinguishes measured zero from unavailable watch time on both Quality views', async ({ page }, testInfo) => {
        await page.goto('/quality/dashboard');
        await page.locator('summary').getByText('تفصيل المؤشرات', { exact: true }).click();
        const ledger = page.locator('.qlt-kpi-ledger');
        const dashboardBar = ledger.getByRole('progressbar', { name: label, exact: true });
        await ledger.scrollIntoViewIfNeeded();
        await page.screenshot({ animations: 'disabled', path: testInfo.outputPath(`watch-dashboard-${width}-${measured}.png`) });
        if (measured) {
          await expect.soft(dashboardBar).toHaveAttribute('aria-valuenow', '0', { timeout: 3000 });
        } else {
          await expect(dashboardBar).toHaveCount(0);
          await expect(ledger.locator('.progress').filter({ hasText: label })).toContainText('غير متاح');
        }

        await page.goto('/quality/engagement');
        const kpi = page.getByRole('link', { name: new RegExp(label) });
        await expect(kpi).toHaveAttribute('href', '/quality/courses?metric=completion');
        const engagementBar = page.getByRole('progressbar', { name: label, exact: true });
        await kpi.scrollIntoViewIfNeeded();
        await page.screenshot({ animations: 'disabled', path: testInfo.outputPath(`watch-engagement-${width}-${measured}.png`) });
        if (measured) {
          await expect.soft(kpi.locator('.sg-kpi-value')).toHaveText('0٪', { timeout: 3000 });
          await expect.soft(engagementBar).toHaveAttribute('aria-valuenow', '0', { timeout: 3000 });
        } else {
          await expect(kpi.locator('.sg-kpi-value')).toHaveText('—');
          await expect(engagementBar).toHaveCount(0);
          await expect(page.locator('.progress').filter({ hasText: label })).toContainText('غير متاح');
        }
        await expect(page.getByRole('progressbar', { name: completedRecords, exact: true })).toHaveAttribute('aria-valuenow', '0');
      });
    });
  }
}
