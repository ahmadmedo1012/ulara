import { test, expect } from './fixtures/e2e';
import { QUALITY_ALERTS } from './fixtures/api-fixtures';

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 } });

    test('loads alerts beyond the first 20 and preserves results on continuation failure', async ({ page }, testInfo) => {
      const counts = { critical: 21, warning: 20, info: 2, total: 43 };
      const critical = Array.from({ length: 21 }, (_, index) => ({
        ...QUALITY_ALERTS.alerts[1]!, id: `critical-${index + 1}`, title: `تنبيه تجريبي حرج ${index + 1}`,
      }));
      const warnings = Array.from({ length: 20 }, (_, index) => ({
        ...QUALITY_ALERTS.alerts[0]!, id: `warning-${index + 1}`, title: `تحذير تجريبي ${index + 1}`,
      }));
      const info = Array.from({ length: 2 }, (_, index) => ({
        ...QUALITY_ALERTS.alerts[2]!, id: `info-${index + 1}`, title: `تنبيه تجريبي للمعلومة ${index + 1}`,
      }));
      const requests: { cursor: string | null; limit: string | null }[] = [];
      let attempts = 0;
      await page.route((url) => url.pathname === '/api/v1/quality/alerts', (route) => {
        const params = new URL(route.request().url()).searchParams;
        const cursor = params.get('cursor');
        const limit = params.get('limit');
        requests.push({ cursor, limit });
        if (cursor === null) return route.fulfill({ json: { data: { alerts: critical.slice(0, 20), counts } } });
        if (limit !== '20') return route.fulfill({ status: 400 });
        if (cursor === 'critical-20') {
          if (++attempts <= 2) return route.fulfill({ status: 503, json: { message: 'تعذّر تحميل التنبيهات' } });
          return route.fulfill({ json: {
            data: { alerts: [critical[20], ...warnings.slice(0, 19)], counts },
            meta: { total: 43, limit: 20, nextCursor: 'warning-19' },
          } });
        }
        if (cursor !== 'warning-19') return route.fulfill({ status: 400 });
        return route.fulfill({ json: {
          // The derived alert list can shift between requests; an overlap is possible.
          data: { alerts: [warnings[17], warnings[19], ...info], counts },
          meta: { total: 43, limit: 20, nextCursor: null },
        } });
      });
      await page.goto('/quality/alerts');
      const filters = page.getByRole('group', { name: 'تصفية التنبيهات بحسب الشدّة' });
      const rows = page.locator('.qlt-alert-row');
      await expect(rows).toHaveCount(20);
      const criticalFilter = filters.getByRole('button', { name: /حرج/ });
      const infoFilter = filters.getByRole('button', { name: /معلومة/ });
      const allFilter = filters.getByRole('button', { name: /الكل/ });
      await expect(criticalFilter).toContainText('21');
      await infoFilter.click();
      await expect(infoFilter).toContainText('2');
      await expect(rows).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath(`quality-alerts-first-slice-${width}.png`) });
      expect(requests).toEqual([{ cursor: null, limit: null }]);
      const loadMore = page.getByRole('button', { name: 'عرض المزيد من التنبيهات' });
      await expect(loadMore).toBeVisible({ timeout: 3000 });
      await loadMore.click();
      const retry = page.getByRole('button', { name: 'إعادة محاولة تحميل المزيد' });
      await expect(retry).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`quality-alerts-retry-${width}.png`) });
      await allFilter.click();
      await expect(rows).toHaveCount(20);
      await expect(page.getByText(critical[0]!.title, { exact: true })).toBeVisible();
      await infoFilter.click();
      await retry.click();
      await expect(infoFilter).toHaveAttribute('aria-pressed', 'true');
      await expect(loadMore).toBeVisible();
      await expect(rows).toHaveCount(0);
      await loadMore.click();
      await expect(rows).toHaveCount(2);
      await expect(page.getByText(info[1]!.title, { exact: true })).toBeVisible();
      await expect(loadMore).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath(`quality-alerts-after-pagination-${width}.png`) });
      await criticalFilter.click();
      await expect(rows).toHaveCount(21);
      await expect(page.getByText(critical[20]!.title, { exact: true })).toBeVisible();
      await allFilter.click();
      await expect(rows).toHaveCount(43);
      expect(requests).toEqual([
        { cursor: null, limit: null },
        ...Array.from({ length: 3 }, () => ({ cursor: 'critical-20', limit: '20' })),
        { cursor: 'warning-19', limit: '20' },
      ]);
    });
  });
}
