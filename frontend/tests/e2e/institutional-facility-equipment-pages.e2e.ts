import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const olderName = 'جهاز المختبر رقم 51';
const equipment = Array.from({ length: 51 }, (_, index) => ({
  id: `audit-equipment-${index + 1}`, facilityId: 'fac_1', nameAr: `جهاز المختبر رقم ${index + 1}`,
  status: 'IN_SERVICE', condition: 'GOOD', programLinkCount: index === 50 ? 2 : 0,
}));

for (const width of [390, 1440]) {
  test.describe(`facility equipment at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('reaches equipment beyond the first 50 and keeps its existing linkage actions', async ({ page }, testInfo) => {
      let recover = false;
      const reads: number[] = [];
      const otherReads: string[] = [];
      const writes: string[] = [];
      page.on('request', (request) => {
        if (/\/operations\/(work-orders|reservations|safety-incidents)$/.test(new URL(request.url()).pathname)) otherReads.push(request.url());
      });
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions', fulfill: ({ route }) => statefulOk(route, { capabilities: ['FACILITIES_MANAGE'] }),
      }, { method: 'GET', pattern: '**/api/v1/operations/equipment?**', fulfill: ({ route, url }) => {
        const number = Number(url.searchParams.get('page') ?? 1);
        const limit = Number(url.searchParams.get('limit'));
        expect(url.searchParams.get('facilityId')).toBe('fac_1');
        expect(limit).toBe(50);
        reads.push(number);
        if (number === 2 && !recover) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'جرد الأجهزة غير متاح مؤقتًا');
        return statefulJson(route, 200, { data: equipment.slice((number - 1) * limit, number * limit), meta: { page: number, limit, total: equipment.length, totalPages: 2 } });
      } }, {
        method: 'GET', pattern: '**/api/v1/academic/programs?**', fulfill: ({ route }) => statefulJson(route, 200, {
          data: [{ id: 'program-equipment-test', nameAr: 'برنامج تشغيل المختبر' }],
          meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
        }),
      }, {
        method: 'POST', pattern: '**/api/v1/operations/equipment/audit-equipment-51/programs', fulfill: ({ route }) => {
          expect(route.request().postDataJSON()).toEqual({ programId: 'program-equipment-test' });
          writes.push('link');
          return statefulOk(route, {});
        },
      }, {
        method: 'DELETE', pattern: '**/api/v1/operations/equipment/audit-equipment-51/programs/program-equipment-test', fulfill: ({ route }) => {
          writes.push('unlink');
          return statefulOk(route, { ok: true });
        },
      }]);
      await page.goto('/institution/facilities/fac_1');
      const ledger = page.locator('section').filter({ has: page.getByRole('heading', { name: 'أجهزة المنشأة', exact: true }) }).last();
      const tail = ledger.getByText('جهاز المختبر رقم 50', { exact: true });
      await expect(tail).toBeVisible();
      await tail.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('first-page-tail.png'), animations: 'disabled' });
      await expect(ledger.getByRole('term').filter({ hasText: olderName })).toHaveCount(0);
      expect([...new Set(reads)]).toEqual([1]);
      const neighborsBefore = [...otherReads];
      await ledger.getByRole('button', { name: 'الصفحة 2', exact: true }).click({ timeout: 4000 });
      await expect(ledger.getByRole('alert')).toContainText('جرد الأجهزة غير متاح مؤقتًا', { timeout: 6500 });
      await expect(ledger.getByRole('button', { name: 'الصفحة 1', exact: true })).toBeVisible();
      await expect(tail).toHaveCount(0);
      await ledger.screenshot({ path: testInfo.outputPath('later-error.png'), animations: 'disabled' });
      const readsBeforeRetry = reads.length;
      recover = true;
      await ledger.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      await expect(ledger.getByRole('term').filter({ hasText: olderName })).toBeVisible();
      await expect(ledger.getByText('برامج: 2', { exact: true })).toBeVisible();
      await expect(ledger.getByRole('button', { name: 'ربط ببرنامج', exact: true })).toBeVisible();
      await expect(ledger.getByRole('button', { name: 'فصل عن برنامج', exact: true })).toBeVisible();
      await ledger.screenshot({ path: testInfo.outputPath('older-equipment.png'), animations: 'disabled' });
      expect([...new Set(reads)]).toEqual([1, 2]);
      expect(reads.slice(readsBeforeRetry)).toEqual([2]);
      expect(otherReads).toEqual(neighborsBefore);

      for (const [action, dialogName, submit] of [
        ['ربط ببرنامج', `ربط «${olderName}» ببرنامج`, 'ربط'],
        ['فصل عن برنامج', `فصل «${olderName}» عن برنامج`, 'فصل'],
      ] as const) {
        await ledger.getByRole('button', { name: action, exact: true }).click();
        const dialog = page.getByRole('dialog', { name: dialogName, exact: true });
        await dialog.getByRole('combobox', { name: 'البرنامج', exact: true }).selectOption('program-equipment-test', { timeout: 7000 });
        await dialog.getByRole('button', { name: submit, exact: true }).click();
        await expect(dialog).toHaveCount(0);
      }
      expect(writes).toEqual(['link', 'unlink']);
    });
  });
}
