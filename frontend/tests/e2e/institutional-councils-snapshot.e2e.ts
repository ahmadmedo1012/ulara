import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const firstPage = Array.from({ length: 20 }, (_, n) => ({ id: `council-${n + 1}`, nameAr: `مجلس الاختبار ${n + 1}`, type: 'UNIVERSITY_COUNCIL', status: 'ACTIVE' }));
const stale = { ...firstPage[0], id: 'council-21', nameAr: 'مجلس قائم في الصفحة الثانية' };
const current = { ...firstPage[0], id: 'dissolved-council', nameAr: 'مجلس منحل في النتائج الحالية', status: 'DISSOLVED' };

for (const width of [390, 1440]) {
  test.describe(`councils register at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('keeps counts, row actions and pagination tied to the settled council query', async ({ page }, info) => {
      let release!: () => void;
      const pendingDissolved = new Promise<void>((resolve) => { release = resolve; });
      const reads: Array<[number, number, string | null, string | null]> = [];
      const writes: string[] = [];
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions',
        fulfill: ({ route }) => statefulOk(route, { capabilities: ['COUNCILS_MANAGE'] }),
      }, {
        method: 'GET', pattern: '**/api/v1/institutional/org-units/tree',
        fulfill: ({ route }) => statefulOk(route, [{ unit: { id: 'faculty-test', type: 'FACULTY', status: 'ACTIVE', nameAr: 'كلية الاختبار' }, children: [] }]),
      }, {
        method: 'PATCH', pattern: '**/api/v1/governance/councils/**',
        fulfill: ({ route }) => { writes.push(route.request().method()); return statefulFail(route, 409, 'UNEXPECTED_TEST_WRITE', 'طلب غير متوقع'); },
      }, {
        method: 'GET', pattern: '**/api/v1/governance/councils?**',
        fulfill: async ({ route, url }) => {
          const n = Number(url.searchParams.get('page'));
          const limit = Number(url.searchParams.get('limit'));
          const status = url.searchParams.get('status');
          const type = url.searchParams.get('type');
          reads.push([n, limit, status, type]);
          if (type === 'SCIENTIFIC_COUNCIL') return statefulFail(route, 403, 'FORBIDDEN', 'لا تتوفر هذه النتائج');
          if (status === 'DISSOLVED') await pendingDissolved;
          const data = status === 'DISSOLVED' ? [current] : status === 'CANCELLED' ? [] : n === 1 ? firstPage : [stale];
          const total = status ? data.length : 21;
          return statefulJson(route, 200, { data, meta: { page: n, limit, total, totalPages: Math.ceil(total / limit) } });
        },
      }]);
      try {
        await page.goto('/institution/councils');
        const kpis = page.getByRole('group', { name: 'مؤشرات', exact: true });
        const values = kpis.locator('.sg-kpi-value');
        const ledger = page.getByRole('region', { name: 'سجلّ المجالس واللجان', exact: true });
        const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'سجلّ المجالس واللجان', exact: true }) }).last();
        const pager = section.getByRole('button', { name: 'الصفحة 2', exact: true });
        const statusFilter = page.getByRole('combobox', { name: 'تصفية بالحالة', exact: true });
        await expect(values).toHaveText(['21', '20', '1']);
        await pager.click();
        const oldLink = ledger.getByRole('link', { name: stale.nameAr, exact: true });
        const oldAction = ledger.getByRole('button', { name: 'إلغاء كتابي', exact: true });
        await expect(oldLink).toBeVisible();
        await expect(oldAction).toBeVisible();
        await expect(values).toHaveText(['21', '1', '1']);
        await expect(pager).toHaveAttribute('aria-current', 'page');

        await statusFilter.selectOption('DISSOLVED');
        await expect.poll(() => reads.at(-1)).toEqual([1, 20, 'DISSOLVED', null]);
        await kpis.screenshot({ path: info.outputPath(`${width}-pending-kpis.png`), animations: 'disabled' });
        await section.screenshot({ path: info.outputPath(`${width}-pending-register.png`), animations: 'disabled' });
        await expect.soft(values).toHaveText(['—', '—', '1'], { timeout: 2_000 });
        await expect.soft(ledger).toHaveAttribute('aria-busy', 'true', { timeout: 2_000 });
        await expect.soft(oldLink).toHaveCount(0, { timeout: 2_000 });
        await expect.soft(oldAction).toHaveCount(0, { timeout: 2_000 });
        await expect.soft(pager).toHaveCount(0, { timeout: 2_000 });
        release();

        await expect(ledger.getByRole('link', { name: current.nameAr, exact: true })).toBeVisible();
        await expect(oldLink).toHaveCount(0);
        await expect(values).toHaveText(['1', '1', '1']);
        await expect(oldAction).toHaveCount(0);
        await expect(pager).toHaveCount(0);
        await kpis.screenshot({ path: info.outputPath(`${width}-settled-kpis.png`), animations: 'disabled' });
        await section.screenshot({ path: info.outputPath(`${width}-settled-register.png`), animations: 'disabled' });

        await statusFilter.selectOption('CANCELLED');
        await expect(values).toHaveText(['0', '0', '1']);
        await expect(ledger).toHaveCount(0);
        await expect(pager).toHaveCount(0);
        await page.getByRole('combobox', { name: 'تصفية بالنوع', exact: true }).selectOption('SCIENTIFIC_COUNCIL');
        await expect(section.getByRole('heading', { name: 'لا تملك صلاحية الوصول', exact: true })).toBeVisible();
        await expect(values).toHaveText(['—', '—', '1']);
        await expect(ledger).toHaveCount(0);
        await expect(pager).toHaveCount(0);
        expect(reads).toEqual([[1, 20, null, null], [2, 20, null, null], [1, 20, 'DISSOLVED', null], [1, 20, 'CANCELLED', null], [1, 20, 'CANCELLED', 'SCIENTIFIC_COUNCIL']]);
        expect(writes).toEqual([]);
      } finally { release(); }
    });
  });
}
