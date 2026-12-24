import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson } from './fixtures/mock-transport';

const ledgers = [
  { name: 'maintenance', heading: 'أوامر الصيانة', endpoint: 'work-orders', cap: 50, record: { kind: 'PREVENTIVE', status: 'OPEN' }, prefix: 'أمر صيانة', older: 'أمر صيانة أقدم غير مكتمل' },
  { name: 'safety', heading: 'سجلات السلامة والحوادث', endpoint: 'safety-incidents', cap: 20, record: { kind: 'OTHER', occurredAt: '2026-12-27T07:00:00Z' }, prefix: 'تقرير سلامة', older: 'تقرير السلامة الأقدم' },
] as const;
for (const width of [390, 1440]) {
  test.describe(`facility history at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    for (const spec of ledgers) {
      test(`reaches the older ${spec.name} record without repaging the other section`, async ({ page }, testInfo) => {
        const rows = Array.from({ length: spec.cap + 1 }, (_value, i) => ({ ...spec.record, facilityId: 'fac_1', id: `${spec.name}-${i + 1}`, titleAr: i === spec.cap ? spec.older : `${spec.prefix} ${i + 1}` }));
        const read: Array<{ facility: string | null; page: number; limit: number }> = [];
        const neighbors: string[] = [];
        const other = ledgers.find((ledger) => ledger !== spec)!;
        page.on('request', (request) => {
          if (new URL(request.url()).pathname.endsWith(`/operations/${other.endpoint}`)) neighbors.push(request.url());
        });
        await installStatefulApi(page, [{ pattern: `**/api/v1/operations/${spec.endpoint}?*`, method: 'GET', fulfill: ({ route, url }) => {
          const n = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit') ?? spec.cap);
          read.push({ facility: url.searchParams.get('facilityId'), page: n, limit });
          return statefulJson(route, 200, { data: rows.slice((n - 1) * limit, n * limit), meta: { page: n, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit) } });
        } }]);
        await page.goto('/institution/facilities/fac_1');
        const ledger = page.locator('section').filter({ has: page.getByRole('heading', { name: spec.heading, exact: true }) }).last();
        const end = ledger.getByText(`${spec.prefix} ${spec.cap}`, { exact: true });
        const old = ledger.getByText(spec.older, { exact: true });
        await expect(end).toBeVisible();
        await expect(old).toHaveCount(0);
        await end.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath('first-page-tail.png'), animations: 'disabled' });
        expect([...new Set(read.map((r) => r.page))]).toEqual([1]);
        const before = [...neighbors];
        await ledger.getByRole('button', { name: 'الصفحة 2', exact: true }).click({ timeout: 4000 });
        await expect(old).toBeVisible();
        await expect(end).toHaveCount(0);
        expect([...new Set(read.map((r) => r.page))]).toEqual([1, 2]);
        expect(read.every((r) => r.facility === 'fac_1' && r.limit === spec.cap)).toBe(true);
        expect(neighbors).toEqual(before);
        await ledger.screenshot({ path: testInfo.outputPath('older-record.png'), animations: 'disabled' });
        await ledger.getByRole('button', { name: 'الصفحة 1', exact: true }).click();
        await expect(end).toBeVisible();
      });
    }
  });
}
