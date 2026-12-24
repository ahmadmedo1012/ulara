import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson } from './fixtures/mock-transport';

const patent = { id: 'output-patent', type: 'PATENT', title: 'براءة في المخرجات المسجلة' };
const publications = Array.from({ length: 10 }, (_, index) => ({ id: `output-publication-${index + 1}`, type: 'PUBLICATION', title: `نشرة علمية رقم ${index + 1}` }));

for (const width of [390, 1440]) {
  test.describe(`research output register at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('changing output type from page two shows the first page of the new type', async ({ page }, testInfo) => {
      const reads: Array<{ type: string | null; page: number }> = [];
      const records = [patent, ...publications];
      const projects = Array.from({ length: 21 }, (_, index) => ({ id: `project-${index + 1}`, status: 'ACTIVE', titleAr: `مشروع مسجل رقم ${index + 1}` }));
      const projectsRead: number[] = [];
      let release!: () => void;
      const holdPatentRead = new Promise<void>((resolve) => { release = resolve; });
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/research-outputs?**', fulfill: async ({ route, url }) => {
          const type = url.searchParams.get('type');
          const number = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit'));
          expect(limit).toBe(10);
          reads.push({ type, page: number });
          if (type === 'PATENT') await holdPatentRead;
          const filtered = type ? records.filter((record) => record.type === type) : records;
          return statefulJson(route, 200, { data: filtered.slice((number - 1) * limit, number * limit), meta: { page: number, limit, total: filtered.length, totalPages: Math.max(1, Math.ceil(filtered.length / limit)) } });
        },
      }, {
        method: 'GET', pattern: '**/api/v1/research-projects?**', fulfill: ({ route, url }) => {
          const number = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit'));
          projectsRead.push(number);
          return statefulJson(route, 200, { data: projects.slice((number - 1) * limit, number * limit), meta: { page: number, limit, total: projects.length, totalPages: 2 } });
        },
      }]);
      await page.goto('/institution/research');
      const projectsRegister = page.locator('section').filter({ has: page.getByRole('heading', { name: 'سجلّ المشاريع البحثية', exact: true }) }).last();
      await projectsRegister.getByRole('button', { name: 'الصفحة 2', exact: true }).click();
      const projectOnPageTwo = projectsRegister.getByText('مشروع مسجل رقم 21', { exact: true });
      await expect(projectOnPageTwo).toBeVisible();
      const projectsBeforeFilter = [...projectsRead];
      const register = page.locator('section').filter({ has: page.getByRole('heading', { name: 'أحدث المخرجات البحثية', exact: true }) }).last();
      const patentRow = register.getByText(patent.title, { exact: true });
      const previousRow = register.getByText('نشرة علمية رقم 10', { exact: true });
      await expect(register.getByText('نشرة علمية رقم 1', { exact: true })).toBeVisible();
      await register.getByRole('button', { name: 'الصفحة 2', exact: true }).click();
      await expect(previousRow).toBeVisible();
      await register.getByLabel('تصفية بنوع المخرج', { exact: true }).selectOption('PATENT');
      try {
        await expect.poll(() => reads.some((request) => request.type === 'PATENT')).toBe(true);
        expect(reads.filter((request) => request.type === 'PATENT').map((request) => request.page)).toEqual([1]);
        await expect(register.locator('[aria-busy="true"]')).toBeVisible();
        await expect(previousRow).toHaveCount(0);
        await register.screenshot({ path: testInfo.outputPath('filter-pending.png'), animations: 'disabled' });
      } finally { release(); }
      await expect(patentRow).toBeVisible();
      await expect(register.getByRole('button', { name: 'الصفحة 2', exact: true })).toHaveCount(0);
      await register.screenshot({ path: testInfo.outputPath('patent-filter-result.png'), animations: 'disabled' });
      await expect(projectOnPageTwo).toBeVisible();
      expect(projectsRead).toEqual(projectsBeforeFilter);
    });
  });
}
