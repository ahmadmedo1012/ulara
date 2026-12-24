import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson } from './fixtures/mock-transport';

const workOrder = { id: 'wo-1', facilityId: 'fac_1', titleAr: 'صيانة مثبتة في السجل', kind: 'PREVENTIVE', status: 'OPEN' };
const incident = { id: 'incident-1', facilityId: 'fac_1', titleAr: 'حادث مثبت في السجل', kind: 'OTHER', occurredAt: '2026-12-27T07:00:00Z' };
for (const width of [390, 1440]) {
  test.describe(`facility record states at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('separates unavailable registers from truly empty and retries them independently', async ({ page }, testInfo) => {
      let release!: () => void;
      const pending = new Promise<void>((resolve) => { release = resolve; });
      let empty = false;
      let ordersRecovered = false;
      let incidentsRecovered = false;
      const reads: string[] = [];
      await installStatefulApi(page, [
        { pattern: '**/api/v1/operations/work-orders?*', method: 'GET', fulfill: async ({ route, url }) => {
          expect(url.searchParams.get('facilityId')).toBe('fac_1');
          reads.push('orders');
          await pending;
          if (!ordersRecovered) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'سجل الصيانة غير متاح مؤقتًا');
          return statefulJson(route, 200, { data: empty ? [] : [workOrder], meta: { page: 1, limit: 50, total: empty ? 0 : 1, totalPages: 1 } });
        } },
        { pattern: '**/api/v1/operations/safety-incidents?*', method: 'GET', fulfill: async ({ route, url }) => {
          expect(url.searchParams.get('facilityId')).toBe('fac_1');
          reads.push('incidents');
          await pending;
          if (!incidentsRecovered) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'سجل السلامة غير متاح مؤقتًا');
          return statefulJson(route, 200, { data: empty ? [] : [incident], meta: { page: 1, limit: 20, total: empty ? 0 : 1, totalPages: 1 } });
        } },
      ]);
      await page.goto('/institution/facilities/fac_1');
      const orders = page.locator('section').filter({ has: page.getByRole('heading', { name: 'أوامر الصيانة', exact: true }) }).last();
      const incidents = page.locator('section').filter({ has: page.getByRole('heading', { name: 'سجلات السلامة والحوادث', exact: true }) }).last();
      try {
        await expect.poll(() => new Set(reads).size).toBe(2);
        await expect(orders.locator('[aria-busy="true"]')).toBeVisible();
        await expect(incidents.locator('[aria-busy="true"]')).toBeVisible();
        await expect(orders.getByText('لا أوامر صيانة مسجلة لهذه المنشأة.', { exact: true })).toHaveCount(0);
        await expect(incidents.getByText('لا سجلات سلامة لهذه المنشأة.', { exact: true })).toHaveCount(0);
        await orders.screenshot({ path: testInfo.outputPath('maintenance-loading.png'), animations: 'disabled' });
        await incidents.screenshot({ path: testInfo.outputPath('safety-loading.png'), animations: 'disabled' });
      } finally {
        release();
      }
      await expect(orders.getByRole('alert')).toContainText('سجل الصيانة غير متاح مؤقتًا', { timeout: 6500 });
      await expect(incidents.getByRole('alert')).toContainText('سجل السلامة غير متاح مؤقتًا');
      await expect(orders.getByText('لا أوامر صيانة مسجلة لهذه المنشأة.', { exact: true })).toHaveCount(0);
      await expect(incidents.getByText('لا سجلات سلامة لهذه المنشأة.', { exact: true })).toHaveCount(0);
      await orders.screenshot({ path: testInfo.outputPath('maintenance-error.png'), animations: 'disabled' });
      await incidents.screenshot({ path: testInfo.outputPath('safety-error.png'), animations: 'disabled' });
      ordersRecovered = true;
      const incidentsBefore = reads.filter((read) => read === 'incidents').length;
      await orders.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      await expect(orders.getByText(workOrder.titleAr, { exact: true })).toBeVisible();
      expect(reads.filter((read) => read === 'incidents')).toHaveLength(incidentsBefore);
      await expect(incidents.getByRole('alert')).toBeVisible();
      incidentsRecovered = true;
      await incidents.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      await expect(incidents.getByText(incident.titleAr, { exact: true })).toBeVisible();

      empty = true;
      await page.reload();
      await expect(orders.getByText('لا أوامر صيانة مسجلة لهذه المنشأة.', { exact: true })).toBeVisible();
      await expect(incidents.getByText('لا سجلات سلامة لهذه المنشأة.', { exact: true })).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
      await orders.screenshot({ path: testInfo.outputPath('maintenance-empty.png'), animations: 'disabled' });
      await incidents.screenshot({ path: testInfo.outputPath('safety-empty.png'), animations: 'disabled' });
    });
  });
}
