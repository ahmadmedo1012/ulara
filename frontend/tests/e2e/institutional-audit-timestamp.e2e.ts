import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson } from './fixtures/mock-transport';

const first = '2026-12-27T22:31:09.123Z';
const second = '2026-12-27T22:31:02.001Z';
const rows = [first, second].map((createdAt, i) => ({ id: `log-${i}`, action: 'reservation.update', resourceType: 'FacilityReservation', resourceId: `reservation-${i}`, ip: '192.0.2.10', createdAt }));
for (const width of [390, 1440]) {
  test.describe(`institutional audit time at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('preserves exact instants and distinguishes records on the same local date and minute', async ({ page }, testInfo) => {
      await installStatefulApi(page, [{ pattern: '**/api/v1/institutional/audit-logs?*', method: 'GET', fulfill: ({ route }) => statefulJson(route, 200, { data: rows, meta: { page: 1, limit: 20, total: 2, totalPages: 1 } }) }]);
      await page.goto('/institution/audit');
      const table = page.getByRole('table', { name: 'سجل التدقيق المؤسسي' });
      await expect(table.getByText('reservation.update', { exact: true })).toHaveCount(2);
      await table.screenshot({ path: testInfo.outputPath('audit-rows.png'), animations: 'disabled' });
      for (const [i, wire, time] of [[0, first, '00:31:09'], [1, second, '00:31:02']] as const) {
        const row = table.getByRole('row').filter({ hasText: `reservation-${i}` });
        const stamp = row.locator('time');
        await expect(stamp).toHaveAttribute('datetime', wire, { timeout: 4000 });
        await expect(stamp.locator('span').first()).toHaveText(/^28\u200f?\/12\u200f?\/2026$/);
        await expect(stamp).toContainText(time);
      }
      await expect(page.getByText(/بتوقيت طرابلس/)).toBeVisible();
    });
  });
}
