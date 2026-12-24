import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const now = '2026-12-24T00:00:00.000Z';
const target = { id: 'project-27', titleAr: 'المشروع البحثي الأقدم', code: 'SERIES-27', status: 'COMPLETED', createdAt: now, updatedAt: now };
const projects = [...Array.from({ length: 26 }, (_, i) => ({ ...target, id: `project-${i + 1}`, code: `SERIES-${i + 1}`, titleAr: `مشروع نشط رقم ${i + 1}`, status: 'ACTIVE' })), target];

for (const width of [390, 1440]) {
  test.describe(`research output project options at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('links an older project independently of the register filter and allows a blank project', async ({ page }, testInfo) => {
      let release!: () => void;
      const firstPickerResponse = new Promise<void>((resolve) => { release = resolve; });
      let recover = false;
      const pickerReads: Array<{ q: string; page: number; status: string | null }> = [];
      const saves: unknown[] = [];
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions', fulfill: ({ route }) => statefulOk(route, { capabilities: ['RESEARCH_PROJECTS_MANAGE'] }),
      }, {
        method: 'GET', pattern: '**/api/v1/research-projects?**', fulfill: async ({ route, url }) => {
          const number = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit') ?? 20);
          const status = url.searchParams.get('status');
          const q = url.searchParams.get('q') ?? '';
          if (limit === 25) {
            pickerReads.push({ q, page: number, status });
            await firstPickerResponse;
            if (number === 2 && !recover) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'قائمة المشاريع غير متاحة مؤقتًا');
          }
          const rows = projects.filter((record) => (!status || record.status === status) && (record.titleAr.includes(q) || record.code.includes(q)));
          return statefulJson(route, 200, { data: rows.slice((number - 1) * limit, number * limit), meta: { page: number, limit, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / limit)) } });
        },
      }, {
        method: 'POST', pattern: '**/api/v1/research-outputs', fulfill: ({ route }) => {
          saves.push(route.request().postDataJSON());
          return statefulOk(route, { id: `output-audit-${saves.length}` });
        },
      }]);
      await page.goto('/institution/research');
      const register = page.getByRole('table', { name: 'المشاريع البحثية', exact: true });
      await expect(register.getByText('مشروع نشط رقم 1', { exact: true })).toBeVisible();
      const projectRegister = page.locator('section').filter({ has: page.getByRole('heading', { name: 'سجلّ المشاريع البحثية', exact: true }) }).last();
      await projectRegister.getByRole('button', { name: 'الصفحة 2', exact: true }).click();
      await expect(register.getByText(target.titleAr, { exact: true })).toBeVisible();
      const filter = page.getByLabel('تصفية بحالة المشروع', { exact: true });
      await filter.selectOption('ACTIVE');
      await expect(register.getByText('مشروع نشط رقم 1', { exact: true })).toBeVisible();
      await expect(register.getByText(target.titleAr, { exact: true })).toHaveCount(0);
      expect(pickerReads).toHaveLength(0);
      const trigger = page.getByRole('button', { name: 'مخرج بحثي', exact: true });
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'مخرج بحثي جديد' });
      const project = dialog.getByRole('combobox', { name: 'المشروع', exact: true });
      await expect(project).toBeVisible();
      await dialog.screenshot({ path: testInfo.outputPath('first-show.png'), animations: 'disabled' });
      try {
        await expect(dialog.getByRole('status').filter({ hasText: 'جارٍ تحميل قائمة المشاريع' })).toBeVisible({ timeout: 4000 });
        await expect.poll(() => pickerReads.length).toBeGreaterThan(0);
      } finally { release(); }
      await expect(project.locator('option[value="project-1"]')).toHaveCount(1);
      const query = dialog.getByRole('searchbox', { name: 'البحث عن مشروع' });
      await query.fill('SERIES');
      await expect.poll(() => pickerReads.some((read) => read.q === 'SERIES' && read.page === 1)).toBe(true);
      const title = dialog.getByRole('textbox', { name: 'العنوان', exact: true });
      await title.fill('مخرج مرتبط بالمشروع الأقدم');
      const type = dialog.getByRole('combobox', { name: 'نوع المخرج', exact: true });
      await type.selectOption({ index: 1 });
      const selectedType = await type.inputValue();
      await dialog.getByRole('button', { name: 'الصفحة 2', exact: true }).click();
      const failure = dialog.getByRole('alert').filter({ hasText: 'تعذَّر تحميل قائمة المشاريع' });
      await expect(failure).toBeVisible();
      await expect(project.locator('option[value="project-1"]')).toHaveCount(0);
      await dialog.screenshot({ path: testInfo.outputPath('page-two-error.png'), animations: 'disabled' });
      recover = true;
      await failure.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      await project.selectOption(target.id);
      await expect(project).toHaveValue(target.id);
      await dialog.screenshot({ path: testInfo.outputPath('older-project-picked.png'), animations: 'disabled' });
      await query.fill('NO_RESULTS');
      await expect(dialog.getByRole('status').filter({ hasText: 'لا مشاريع في نتائج البحث' })).toBeVisible();
      await expect(project).toHaveValue(target.id);
      await expect(title).toHaveValue('مخرج مرتبط بالمشروع الأقدم');
      await dialog.getByRole('button', { name: 'تسجيل', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
      expect(saves[0]).toEqual({ type: selectedType, title: 'مخرج مرتبط بالمشروع الأقدم', projectId: target.id });
      await expect(filter).toHaveValue('ACTIVE');
      await expect(register.getByText('مشروع نشط رقم 1', { exact: true })).toBeVisible();
      expect(pickerReads.every((read) => read.status === null)).toBe(true);
      expect(pickerReads.filter((read) => read.q === 'SERIES' && read.page === 2).length).toBeGreaterThan(1);

      await trigger.click();
      await expect(project).toHaveValue('');
      await expect(query).toHaveValue('');
      await title.fill('مخرج بدون مشروع');
      await type.selectOption(selectedType);
      await dialog.getByRole('button', { name: 'تسجيل', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(saves[1]).toEqual({ type: selectedType, title: 'مخرج بدون مشروع' });
    });
  });
}
