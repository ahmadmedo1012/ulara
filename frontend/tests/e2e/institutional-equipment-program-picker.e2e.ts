import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const equipment = { id: 'equipment-program-audit', nameAr: 'جهاز برنامج المختبر', status: 'IN_SERVICE', condition: 'GOOD', programLinkCount: 1 };
const target = { id: 'eligible-program-101', nameAr: 'البرنامج النشط رقم 101', code: 'AUDIT-101', kind: 'TECHNICAL', status: 'ACTIVE' };
const regular = Array.from({ length: 100 }, (_, i) => ({ ...target, id: `eligible-program-${i + 1}`, nameAr: `برنامج نشط رقم ${i + 1}`, code: `AUDIT-${i + 1}` }));
const programs = [...regular, target, { ...target, id: 'old-inactive', code: 'AUDIT-INACTIVE', status: 'CLOSED' }];

for (const width of [390, 1440]) {
  test.describe(`facility equipment program options at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('searches and pages active programs for the existing link and unlink actions', async ({ page }, testInfo) => {
      const reads: Array<{ page: number; limit: number; status: string | null; q: string }> = [];
      const writes: string[] = [];
      let recover = false;
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions', fulfill: ({ route }) => statefulOk(route, { capabilities: ['FACILITIES_MANAGE'] }),
      }, {
        method: 'GET', pattern: '**/api/v1/academic/programs?**', fulfill: ({ route, url }) => {
          const number = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit') ?? 20);
          const status = url.searchParams.get('status');
          const q = url.searchParams.get('q') ?? '';
          reads.push({ page: number, limit, status, q });
          if (number === 2 && !recover) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'قائمة البرامج غير متاحة مؤقتًا');
          const rows = programs.filter((p) => (!status || p.status === status) && (p.code.includes(q) || p.nameAr.includes(q)));
          return statefulJson(route, 200, { data: rows.slice((number - 1) * limit, number * limit), meta: { page: number, limit, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / limit)) } });
        },
      }, {
        method: 'GET', pattern: '**/api/v1/operations/equipment?**', fulfill: ({ route, url }) => {
          expect(url.searchParams.get('facilityId')).toBe('fac_1');
          return statefulJson(route, 200, { data: [equipment], meta: { page: 1, limit: 50, total: 1, totalPages: 1 } });
        },
      }, {
        method: 'POST', pattern: `**/api/v1/operations/equipment/${equipment.id}/programs`, fulfill: ({ route }) => {
          expect(route.request().postDataJSON()).toEqual({ programId: target.id });
          writes.push('link');
          return statefulJson(route, 201, { data: {} });
        },
      }, {
        method: 'DELETE', pattern: `**/api/v1/operations/equipment/${equipment.id}/programs/${target.id}`, fulfill: ({ route }) => {
          writes.push('unlink');
          return statefulOk(route, { ok: true });
        },
      }]);
      await page.goto('/institution/facilities/fac_1');
      const ledger = page.locator('section').filter({ has: page.getByRole('heading', { name: 'أجهزة المنشأة', exact: true }) }).last();
      const link = ledger.getByRole('button', { name: 'ربط ببرنامج', exact: true });
      await expect(link).toBeVisible();
      expect(reads).toHaveLength(0);
      await link.click();
      const dialog = page.getByRole('dialog', { name: `ربط «${equipment.nameAr}» ببرنامج`, exact: true });
      const picker = dialog.getByRole('combobox', { name: 'البرنامج', exact: true });
      await picker.selectOption('eligible-program-100');
      await expect(picker).toHaveValue('eligible-program-100');
      await dialog.getByRole('button', { name: 'الصفحة 2', exact: true }).click({ timeout: 4000 });
      const failure = dialog.getByRole('alert').filter({ hasText: 'تعذَّر تحميل قائمة البرامج' });
      await expect(failure).toBeVisible();
      await expect(picker.locator('option[value="eligible-program-1"]')).toHaveCount(0);
      await dialog.screenshot({ path: testInfo.outputPath('page-two-error.png'), animations: 'disabled' });
      recover = true;
      await failure.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      await picker.selectOption(target.id);
      await expect(picker).toHaveValue(target.id);
      await dialog.screenshot({ path: testInfo.outputPath('program-101-picked.png'), animations: 'disabled' });
      await dialog.getByRole('button', { name: 'الصفحة 1', exact: true }).click();
      await expect(picker.locator('option[value="eligible-program-100"]')).toHaveCount(1);
      await expect(picker).toHaveValue(target.id);
      await picker.selectOption('eligible-program-100');
      const search = dialog.getByRole('searchbox', { name: 'البحث عن برنامج', exact: true });
      await search.fill('AUDIT-101');
      await expect.poll(() => reads.some((read) => read.q === 'AUDIT-101' && read.page === 1)).toBe(true);
      await picker.selectOption(target.id);
      await expect(picker).toHaveValue(target.id);
      await dialog.getByRole('button', { name: 'ربط', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(writes).toEqual(['link']);

      await ledger.getByRole('button', { name: 'فصل عن برنامج', exact: true }).click();
      const unlink = page.getByRole('dialog', { name: `فصل «${equipment.nameAr}» عن برنامج`, exact: true });
      const unlinkSearch = unlink.getByRole('searchbox', { name: 'البحث عن برنامج', exact: true });
      await expect(unlinkSearch).toHaveValue('');
      await unlinkSearch.fill('AUDIT-101');
      await unlink.getByRole('combobox', { name: 'البرنامج', exact: true }).selectOption(target.id);
      await unlink.getByRole('button', { name: 'فصل', exact: true }).click();
      await expect(unlink).toHaveCount(0);
      expect(writes).toEqual(['link', 'unlink']);
      expect(reads.every(({ limit, status }) => limit === 100 && status === 'ACTIVE')).toBe(true);
    });
  });
}
