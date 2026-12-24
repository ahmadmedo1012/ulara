import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';
import { INSTITUTION_PROGRAMS_PAGE, MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';

const program = INSTITUTION_PROGRAMS_PAGE.data[0]!;
const version = { id: 'ver_picker', programId: program.id, label: 'خطة الاختبار', status: 'DRAFT', _count: { courses: 0 } };
const target = { id: 'course-later', name: 'هندسة أنظمة الاختبار', code: 'SWE999' };
const courses = [...Array.from({ length: 100 }, (_, i) => ({ id: `course-${i}`, name: `مقرر الاختبار ${i + 1}`, code: `TST${i + 1}` })), target];
for (const width of [390, 1440]) {
  test.describe(`institutional plan course picker at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('finds and links a catalog course beyond the first 100 from this institution only', async ({ page }, testInfo) => {
      const catalogReads: Array<{ scope: string | null; q: string | null }> = [];
      let linked: unknown;
      let targetAvailable = false;
      let previousSettled = false;
      let releasePrevious!: () => void;
      const previousRequest = new Promise<void>((resolve) => { releasePrevious = resolve; });
      const previousTerm = courses[0]!.code;
      await installStatefulApi(page, [
        { pattern: '**/api/v1/me/permissions', method: 'GET', fulfill: ({ route }) => statefulOk(route, { capabilities: ['PROGRAMS_MANAGE'] }) },
        { pattern: `**/api/v1/academic/programs/${program.id}`, method: 'GET', fulfill: ({ route }) => statefulOk(route, { ...program, versions: [version] }) },
        { pattern: '**/api/v1/academic/program-versions/ver_picker/courses', method: 'GET', fulfill: ({ route }) => statefulOk(route, linked ? [{ id: 'link-target', courseId: target.id, course: target, kind: 'CORE' }] : []) },
        { pattern: '**/api/v1/academic/program-versions/ver_picker/courses', method: 'POST', fulfill: ({ route }) => {
          linked = route.request().postDataJSON();
          return statefulOk(route, { id: 'link-target', courseId: target.id, course: target, kind: 'CORE' });
        } },
        { pattern: '**/api/v1/courses?*', method: 'GET', fulfill: async ({ route, url }) => {
          const limit = Number(url.searchParams.get('limit') ?? 20);
          const n = Number(url.searchParams.get('page') ?? 1);
          const scope = url.searchParams.get('institutionSlug');
          const q = url.searchParams.get('q');
          catalogReads.push({ scope, q });
          if (q === previousTerm) {
            await previousRequest;
            // Moving on can cancel this request; either way its rows must stay out of the new result.
            await statefulJson(route, 200, { data: [courses[0]], meta: { page: 1, limit, total: 1, totalPages: 1 } }).catch(() => undefined);
            previousSettled = true;
            return;
          }
          if (q === target.code && !targetAvailable) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'تعذّر تحميل دليل المقررات مؤقتًا');
          const results = courses.filter((course) => !q || course.name.includes(q) || course.code.includes(q));
          return statefulJson(route, 200, { data: results.slice((n - 1) * limit, n * limit), meta: { page: n, limit, total: results.length, totalPages: Math.max(1, Math.ceil(results.length / limit)) } });
        } },
      ]);
      await page.goto(`/institution/programs/${program.id}`);
      const open = page.getByRole('button', { name: 'ربط مقرر', exact: true });
      await expect(open).toBeVisible();
      expect(catalogReads).toHaveLength(0);
      await open.click();
      const dialog = page.getByRole('dialog', { name: 'ربط مقرر بالخطة' });
      const select = dialog.getByRole('combobox', { name: 'المقرر', exact: true });
      await expect(select.locator(`option[value="${courses[0]!.id}"]`)).toHaveCount(1);
      await expect(select.locator(`option[value="${target.id}"]`)).toHaveCount(0);
      await dialog.screenshot({ path: testInfo.outputPath('initial-options.png'), animations: 'disabled' });
      const kind = dialog.getByRole('combobox', { name: 'الصنف داخل الخطة', exact: true });
      await kind.selectOption('CORE');
      const search = dialog.getByRole('searchbox', { name: 'البحث في مقررات المؤسسة' });
      await search.fill(previousTerm, { timeout: 4000 });
      try {
        await expect.poll(() => catalogReads.some((r) => r.q === previousTerm)).toBe(true);
        await search.fill(target.code);
        const failure = dialog.getByRole('alert').filter({ hasText: 'تعذَّر تحميل قائمة المقررات.' });
        await expect(failure).toBeVisible();
        await expect(select.locator(`option[value="${courses[0]!.id}"]`)).toHaveCount(0);
        await dialog.screenshot({ path: testInfo.outputPath('course-search-error.png'), animations: 'disabled' });
        targetAvailable = true;
        await failure.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
        await expect(select.locator(`option[value="${target.id}"]`)).toHaveCount(1);
      } finally { releasePrevious(); }
      await expect.poll(() => previousSettled).toBe(true);
      await expect(select.locator(`option[value="${courses[0]!.id}"]`)).toHaveCount(0);
      await select.selectOption(target.id);
      await expect(kind).toHaveValue('CORE');
      await dialog.screenshot({ path: testInfo.outputPath('matching-course.png'), animations: 'disabled' });
      await search.fill('لا توجد نتيجة مطابقة');
      await expect(dialog.getByText('لا مقررات تطابق البحث.')).toBeVisible();
      await expect(select).toHaveValue(target.id);
      await expect(kind).toHaveValue('CORE');
      await dialog.getByRole('button', { name: 'ربط', exact: true }).click();
      await expect(page.getByRole('table', { name: 'مقررات الخطة الدراسية' }).getByText(target.code, { exact: true })).toBeVisible();
      expect(linked).toEqual({ courseId: target.id, kind: 'CORE' });
      expect(catalogReads.some((r) => r.q === target.code)).toBe(true);
      expect(catalogReads.every((r) => r.scope === MY_INSTITUTION_PROFILE.institution.slug)).toBe(true);
    });
  });
}
