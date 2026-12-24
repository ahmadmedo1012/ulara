import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';

for (const width of [390, 1440]) {
  test.describe(`research output register at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('shows a newly saved matching output without a reload', async ({ page }, testInfo) => {
      const title = 'نشرة بحثية مسجلة الآن';
      const records = [{ id: 'first-output', type: 'PUBLICATION', title: 'نشرة علمية رقم 1' }];
      const reads: Array<{ type: string | null; page: string | null; limit: string | null }> = [];
      let projectReads = 0;
      const saved: unknown[] = [];
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions', fulfill: ({ route }) => statefulOk(route, { capabilities: ['RESEARCH_PROJECTS_MANAGE'] }),
      }, {
        method: 'GET', pattern: '**/api/v1/research-projects?**', fulfill: ({ route, url }) => {
          const limit = Number(url.searchParams.get('limit'));
          if (limit === 20) projectReads += 1;
          return statefulJson(route, 200, { data: [], meta: { page: 1, limit, total: 0, totalPages: 1 } });
        },
      }, {
        method: 'GET', pattern: '**/api/v1/research-outputs?**', fulfill: ({ route, url }) => {
          const type = url.searchParams.get('type');
          const rows = type ? records.filter((record) => record.type === type) : [...records];
          reads.push({ type, page: url.searchParams.get('page'), limit: url.searchParams.get('limit') });
          return statefulJson(route, 200, { data: rows, meta: { page: 1, limit: 10, total: rows.length, totalPages: 1 } });
        },
      }, {
        method: 'POST', pattern: '**/api/v1/research-outputs', fulfill: ({ route }) => {
          saved.push(route.request().postDataJSON());
          const output = { id: 'output-created', type: 'PUBLICATION', title };
          records.unshift(output);
          return statefulJson(route, 201, { data: output });
        },
      }]);
      await page.goto('/institution/research');
      const register = page.locator('section').filter({ has: page.getByRole('heading', { name: 'أحدث المخرجات البحثية', exact: true }) }).last();
      const filter = register.getByLabel('تصفية بنوع المخرج', { exact: true });
      await filter.selectOption('PUBLICATION');
      await expect(register.getByText('نشرة علمية رقم 1', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'مخرج بحثي', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'مخرج بحثي جديد', exact: true });
      await dialog.getByRole('combobox', { name: 'نوع المخرج', exact: true }).selectOption('PUBLICATION');
      await dialog.getByRole('textbox', { name: 'العنوان', exact: true }).fill(title);
      const beforeSave = reads.length;
      const projectReadsBefore = projectReads;
      await dialog.getByRole('button', { name: 'تسجيل', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(saved).toEqual([{ title, type: 'PUBLICATION' }]);
      await expect(filter).toHaveValue('PUBLICATION');
      await expect(register.getByText(title, { exact: true })).toBeVisible({ timeout: 4000 });
      await expect.poll(() => projectReads).toBe(projectReadsBefore + 1);
      expect(reads.slice(beforeSave)).toEqual([{ type: 'PUBLICATION', page: '1', limit: '10' }]);
      await register.screenshot({ path: testInfo.outputPath('post-save-register.png'), animations: 'disabled' });
    });
  });
}
