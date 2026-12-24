import { test, expect } from './fixtures/e2e';
import { OWNER_REALTIME } from './fixtures/api-fixtures';

const combined = 'جلسات مجدولة أو مباشرة';

for (const width of [390, 1440]) {
  test.describe(`${width}px: four scheduled, none live`, () => {
    test.use({
      e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
      apiOverrides: [{ method: 'GET', path: '/owner/realtime', json: { data: {
        // The API's activeSessions includes SCHEDULED and LIVE;
        // liveBroadcasts only includes LIVE.
        ...OWNER_REALTIME, activeSessions: 4, liveBroadcasts: 0,
      } } }],
    });

    test('dashboard identifies scheduled-or-live sessions separately from live broadcasts', async ({ page }, testInfo) => {
      await page.goto('/owner/dashboard');
      const live = page.locator('.owner-health-row').filter({ hasText: 'بثّ مباشر جارٍ' });
      await expect(live.locator('.owner-health-value')).toHaveText('0');
      await expect(live.locator('.owner-health-dot')).toHaveClass(/neutral/);
      await expect(page.getByText('جلسات نشطة الآن', { exact: true })).toHaveCount(0, { timeout: 4000 });
      const combinedRow = page.locator('.owner-health-row').filter({ has: page.getByText(combined, { exact: true }) });
      await expect(combinedRow.locator('.owner-health-value')).toHaveText('4');
      await expect(combinedRow.locator('.owner-health-dot')).toHaveClass(/neutral/);
      await expect(page.locator('.owner-live-meta-cell').filter({ hasText: combined })).toContainText('4');
      await expect(page.locator('.pf-stat').filter({ hasText: combined })).toContainText('4');
      await combinedRow.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`owner-dashboard-sessions-${width}.png`) });
    });

    test('live monitor states scheduled-or-live in the visible and announced labels', async ({ page }, testInfo) => {
      await page.goto('/owner/realtime');
      const metrics = page.getByRole('region', { name: 'مؤشرات المراقبة الحيّة للمنصّة' });
      await expect(metrics.getByRole('definition').filter({ hasText: 'بثّ مباشر: 0' })).toBeVisible();
      await expect(metrics.getByRole('term').filter({ hasText: 'الجلسات النشطة' })).toHaveCount(0, { timeout: 4000 });
      await expect(metrics.getByRole('term').filter({ hasText: combined })).toBeVisible();
      await expect(metrics.getByRole('definition').filter({ hasText: `${combined}: 4` })).toBeVisible();
      await metrics.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`owner-monitor-sessions-${width}.png`) });
    });
  });
}
