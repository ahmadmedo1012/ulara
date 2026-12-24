import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';

const last = { id: 'older-request', facilityId: 'fac_1', purpose: 'طلب قديم ينتظر القرار', startsAt: '2026-12-27T06:00:00Z', endsAt: '2026-12-27T08:00:00Z', status: 'REQUESTED' };
const rows = Array.from({ length: 20 }, (_, index) => ({
  ...last, id: `booked-${index + 1}`, purpose: `حجز رقم ${index + 1}`, status: 'APPROVED',
  startsAt: new Date(Date.UTC(2027, 0, 20 - index, 6)).toISOString(),
  endsAt: new Date(Date.UTC(2027, 0, 20 - index, 8)).toISOString(),
}));
for (const width of [390, 1440]) {
  test.describe(`facility reservation pages at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('reaches and decides a pending request beyond the first page', async ({ page }, testInfo) => {
      let status = 'REQUESTED';
      const reads: Array<[string | null, number, number]> = [];
      const updates: unknown[] = [];
      const readPages = () => [...new Set(reads.map(([, n]) => n))];
      await installStatefulApi(page, [
        { pattern: '**/api/v1/me/permissions', method: 'GET', fulfill: ({ route }) => statefulOk(route, { capabilities: ['FACILITIES_MANAGE'] }) },
        { pattern: '**/api/v1/operations/reservations?*', method: 'GET', fulfill: ({ route, url }) => {
          const n = Number(url.searchParams.get('page') || 1);
          const limit = Number(url.searchParams.get('limit') || 20);
          reads.push([url.searchParams.get('facilityId'), n, limit]);
          return statefulJson(route, 200, { data: n === 1 ? rows : [{ ...last, status }], meta: { page: n, limit, total: 21, totalPages: 2 } });
        } },
        { pattern: '**/api/v1/operations/reservations/older-request', method: 'PATCH', fulfill: ({ route }) => {
          const body = route.request().postDataJSON() as { status: string };
          updates.push(body);
          status = body.status;
          return statefulOk(route, { ...last, status });
        } },
      ]);
      await page.goto('/institution/facilities/fac_1');
      const bookings = page.locator('section').filter({ has: page.getByRole('heading', { name: 'الحجوزات', exact: true }) }).last();
      const old = bookings.locator('.inst-detail-row').filter({ hasText: last.purpose });
      await expect(bookings.getByText('حجز رقم 20', { exact: true })).toBeVisible();
      await expect(old).toHaveCount(0);
      expect(readPages()).toEqual([1]);
      await bookings.getByText('حجز رقم 20', { exact: true }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('page-one-tail.png'), animations: 'disabled' });
      const pageTwo = bookings.getByRole('button', { name: 'الصفحة 2', exact: true });
      await pageTwo.click({ timeout: 4000 });
      await expect(pageTwo).toHaveAttribute('aria-current', 'page');
      await expect(old).toContainText('08:00');
      await expect(old).toContainText('10:00');
      await expect(bookings.getByText('حجز رقم 20', { exact: true })).toHaveCount(0);
      expect(readPages()).toEqual([1, 2]);
      const pageTwoReads = reads.filter(([, n]) => n === 2).length;
      await bookings.screenshot({ path: testInfo.outputPath('second-page.png'), animations: 'disabled' });
      await old.getByRole('button', { name: 'اعتماد', exact: true }).click();
      await expect(old.getByText('معتمد', { exact: true })).toBeVisible();
      await expect(old.getByRole('button', { name: 'اعتماد', exact: true })).toHaveCount(0);
      expect(updates).toEqual([{ status: 'APPROVED' }]);
      expect(reads.filter(([, n]) => n === 2).length).toBeGreaterThan(pageTwoReads);
      expect(reads.every(([id, , limit]) => id === 'fac_1' && limit === 20)).toBe(true);
      await bookings.getByRole('button', { name: 'الصفحة 1', exact: true }).click();
      await expect(bookings.getByText('حجز رقم 20', { exact: true })).toBeVisible();
    });
  });
}
