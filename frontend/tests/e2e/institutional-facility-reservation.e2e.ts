import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const existing = [
  { id: 'r1', facilityId: 'fac_1', purpose: 'الفترة الصباحية', startsAt: '2026-12-27T06:00:00Z', endsAt: '2026-12-27T08:00:00Z', status: 'REQUESTED' },
  { id: 'r2', facilityId: 'fac_1', purpose: 'الفترة المسائية', startsAt: '2026-12-27T11:00:00Z', endsAt: '2026-12-27T13:00:00Z', status: 'REQUESTED' },
];

for (const width of [390, 1440]) {
  test.describe(`facility reservation at ${width}px`, () => {
    // The shared fixture uses browser UTC, intentionally different from Tripoli.
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('distinguishes actual hours and accepts only a positive booking interval', async ({ page }, testInfo) => {
      const requests: unknown[] = [];
      const rows = [...existing];
      await installStatefulApi(page, [
        { pattern: '**/api/v1/me/permissions', method: 'GET',
          fulfill: ({ route }) => statefulOk(route, { capabilities: ['FACILITIES_MANAGE'] }) },
        { pattern: '**/api/v1/operations/reservations?*', method: 'GET',
          fulfill: ({ route }) => statefulJson(route, 200, { data: rows, meta: { page: 1, limit: 20, total: rows.length, totalPages: 1 } }) },
        { pattern: '**/api/v1/operations/reservations', method: 'POST',
          fulfill: ({ route }) => {
            const body = route.request().postDataJSON() as { facilityId: string; purpose: string; startsAt: string; endsAt: string };
            requests.push(body);
            if (!(Date.parse(body.endsAt) > Date.parse(body.startsAt))) {
              return statefulFail(route, 400, 'RESERVATION_WINDOW_INVALID', 'نهاية الحجز يجب أن تكون بعد بدايته');
            }
            const row = { ...body, id: 'r3', status: 'REQUESTED' };
            rows.unshift(row);
            return statefulJson(route, 201, { data: row });
          } },
      ]);
      await page.goto('/institution/facilities/fac_1');
      const bookings = page.locator('section').filter({ has: page.getByRole('button', { name: 'طلب حجز', exact: true }) }).last();
      const morning = bookings.locator('dd').nth(0);
      const afternoon = bookings.locator('dd').nth(1);
      for (const [row, start, end] of [[morning, '08:00', '10:00'], [afternoon, '13:00', '15:00']] as const) {
        await expect(row).toContainText(start);
        await expect(row).toContainText(end);
        await expect(row.getByRole('button', { name: 'اعتماد' })).toBeVisible();
        await expect(row.getByRole('button', { name: 'رفض' })).toBeVisible();
      }
      await bookings.screenshot({ path: testInfo.outputPath('distinguishable-reservations.png'), animations: 'disabled' });
      await bookings.getByRole('button', { name: 'طلب حجز', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'طلب حجز المنشأة' });
      const starts = dialog.getByLabel(/تاريخ ووقت البدء/);
      const ends = dialog.getByLabel(/تاريخ ووقت الانتهاء/);
      await expect(dialog.getByText('أدخل التاريخ والوقت بتوقيت طرابلس.')).toBeVisible();
      await expect(starts).toHaveAttribute('type', 'datetime-local');
      await expect(ends).toHaveAttribute('type', 'datetime-local');
      await dialog.getByLabel(/الغرض من الحجز/).fill('حصة ساعتين');
      await starts.fill('2026-12-28T08:00');
      const submit = dialog.getByRole('button', { name: 'طلب', exact: true });
      for (const invalid of ['2026-12-28T08:00', '2026-12-28T07:00']) {
        await ends.fill(invalid);
        await submit.click();
        await expect(dialog.getByRole('alert')).toHaveText('نهاية الحجز يجب أن تكون بعد بدايته.');
        expect(requests).toHaveLength(0);
      }
      await dialog.screenshot({ path: testInfo.outputPath('invalid-window.png'), animations: 'disabled' });
      await ends.fill('2026-12-28T11:00');
      await expect(dialog.getByRole('alert')).not.toBeVisible();
      await dialog.screenshot({ path: testInfo.outputPath('same-day-form.png'), animations: 'disabled' });
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/operations/reservations')),
        submit.click(),
      ]);
      expect(response.status()).toBe(201);
      expect(requests).toEqual([{ facilityId: 'fac_1', purpose: 'حصة ساعتين', startsAt: '2026-12-28T06:00:00.000Z', endsAt: '2026-12-28T09:00:00.000Z' }]);
      await expect(dialog).not.toBeVisible();
      await expect(bookings.getByText('حصة ساعتين')).toBeVisible();
      await expect(bookings).toContainText('11:00');
    });
  });
}
