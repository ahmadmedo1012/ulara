import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const oldPlan = { id: 'stale-plan', planText: 'خطة معالجة الاختبار القديمة', status: 'PLANNED' };
const firstPage = Array.from({ length: 10 }, (_, i) => ({ id: `finding-${i + 1}`, titleAr: `ملاحظة الاختبار ${i + 1}`, severity: 'CRITICAL', status: 'OPEN', correctiveActions: [] }));
const olderOpen = { ...firstPage[0], id: 'finding-11', titleAr: 'ملاحظة مفتوحة في الصفحة الثانية', correctiveActions: [oldPlan] };
const resolved = { ...firstPage[0], id: 'finding-12', titleAr: 'ملاحظة الاختبار المعالجة', status: 'RESOLVED' };

for (const width of [390, 1440]) {
  test.describe(`compliance findings at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('shows the open count for the current page and never shows the previous rows or plans under a new filter', async ({ page }, info) => {
      let release!: () => void;
      const pendingResolved = new Promise<void>((resolve) => { release = resolve; });
      const reads: Array<[number, number, string | null, string | null]> = [];
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions', fulfill: ({ route }) => statefulOk(route, { capabilities: ['ACCREDITATION_MANAGE'] }),
      }, {
        method: 'GET', pattern: '**/api/v1/compliance/findings?**', fulfill: async ({ route, url }) => {
          const n = Number(url.searchParams.get('page'));
          const limit = Number(url.searchParams.get('limit'));
          const status = url.searchParams.get('status');
          const severity = url.searchParams.get('severity');
          reads.push([n, limit, status, severity]);
          if (severity === 'MAJOR') return statefulFail(route, 403, 'FORBIDDEN', 'لا تتوفر هذه النتائج');
          if (status === 'RESOLVED') await pendingResolved;
          const rows = status ? [resolved] : n === 1 ? firstPage : [olderOpen, resolved];
          const total = status ? rows.length : 12;
          return statefulJson(route, 200, { data: rows, meta: { page: n, limit, total, totalPages: Math.ceil(total / limit) } });
        },
      }]);
      try {
        await page.goto('/institution/licenses');
        const kpis = page.getByRole('group', { name: 'مؤشرات', exact: true });
        const allKpiValues = kpis.locator('.sg-kpi-value');
        const kpi = kpis.locator('.sg-kpi').filter({ hasText: 'OPEN FINDINGS' });
        const ledger = page.getByRole('region', { name: 'سجل الملاحظات', exact: true });
        const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'الملاحظات وخطط المعالجة', exact: true }) }).last();
        const pager = section.getByRole('button', { name: 'الصفحة التالية', exact: true });
        await expect(allKpiValues).toHaveText(['1', '0', '10']);
        await expect(kpi).toContainText('ملاحظات مفتوحة في الصفحة الحالية');
        await section.getByRole('button', { name: 'الصفحة 2', exact: true }).click();
        await expect(ledger.getByText(olderOpen.titleAr, { exact: true })).toBeVisible();
        await expect(allKpiValues).toHaveText(['1', '0', '1']);
        await expect(ledger.getByRole('row', { name: /ملاحظة مفتوحة في الصفحة الثانية/ }).getByRole('button', { name: 'خطة معالجة', exact: true })).toBeVisible();
        await expect(section.getByText(oldPlan.planText, { exact: false })).toBeVisible();
        await expect(pager).toBeDisabled();
        await kpis.screenshot({ path: info.outputPath(`${width}-page-two-kpis.png`), animations: 'disabled' });

        await section.getByRole('combobox', { name: 'تصفية بحالة الملاحظة', exact: true }).selectOption('RESOLVED');
        await expect.poll(() => reads.at(-1)).toEqual([1, 10, 'RESOLVED', null]);
        await expect(allKpiValues).toHaveText(['1', '0', '—']);
        await expect(ledger).toHaveCount(0);
        await expect(section.getByRole('button', { name: 'خطة معالجة', exact: true })).toHaveCount(0);
        await expect(section.getByText(oldPlan.planText, { exact: false })).toHaveCount(0);
        await expect(pager).toHaveCount(0);
        await section.screenshot({ path: info.outputPath(`${width}-filter-pending.png`), animations: 'disabled' });
        release();
        await expect(ledger.getByText(resolved.titleAr, { exact: true })).toBeVisible();
        await expect(ledger.getByText(olderOpen.titleAr, { exact: true })).toHaveCount(0);
        await expect(allKpiValues).toHaveText(['1', '0', '0']);
        await expect(pager).toHaveCount(0);
        await kpis.screenshot({ path: info.outputPath(`${width}-resolved-kpis.png`), animations: 'disabled' });
        await ledger.screenshot({ path: info.outputPath(`${width}-resolved-register.png`), animations: 'disabled' });

        await section.getByRole('combobox', { name: 'تصفية بالخطورة', exact: true }).selectOption('MAJOR');
        await expect(section.getByRole('heading', { name: 'لا تملك صلاحية الوصول', exact: true })).toBeVisible();
        await expect(allKpiValues).toHaveText(['1', '0', '—']);
        await expect(ledger).toHaveCount(0);
        expect(reads).toEqual([[1, 10, null, null], [2, 10, null, null], [1, 10, 'RESOLVED', null], [1, 10, 'RESOLVED', 'MAJOR']]);
      } finally { release(); }
    });
  });
}
