import { test, expect } from './fixtures/e2e';
import { QUALITY_CURRICULUM } from './fixtures/api-fixtures';

const facultyFixture = QUALITY_CURRICULUM[0]!;
const departmentFixture = facultyFixture.departments[0]!;
const course = departmentFixture.courses[0]!;
const courses = Array.from({ length: 25 }, (_, i) => ({
  ...course, id: `curriculum-cap-${i}`, code: `CAP-${i + 1}`, name: `مقرّر تجريبي ${i + 1}`,
}));

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 } });

    for (const known of [true, false]) {
      test(`a capped curriculum slice does not pose as the full catalogue (${known ? 'known' : 'unknown'} total)`, async ({ page }, testInfo) => {
        const curriculum = [{
          ...facultyFixture,
          departments: [{ ...departmentFixture, courses, ...(known ? { _count: { courses: 26 } } : {}) }],
        }];
        await page.route((url) => url.pathname === '/api/v1/quality/curriculum', (route) => route.fulfill({ json: { data: curriculum } }));
        await page.goto('/quality/curriculum');
        const rows = page.locator('.qlt-course-row');
        const kpis = page.getByRole('group', { name: 'مؤشرات', exact: true }).locator('.sg-kpi');
        const total = kpis.first();
        const controls = page.getByRole('group', { name: 'تمييز المقرّرات بحسب اكتمال المحتوى' });
        const faculty = page.getByRole('region', { name: facultyFixture.name, exact: true });
        const coverage = known ? 'يُعرض 25 من 26' : 'المعروض: 25 · الإجمالي غير متاح';
        await expect(rows).toHaveCount(25);
        await page.screenshot({ animations: 'disabled', path: testInfo.outputPath(`curriculum-${known ? 'known' : 'unknown'}-${width}.png`) });
        await expect(total.locator('.sg-kpi-value')).toHaveText(known ? '26' : '25', { timeout: 3000 });
        await expect(total.locator('.sg-kpi-label')).toHaveText(known ? 'إجمالي المقرّرات' : 'المقرّرات المعروضة', { timeout: 3000 });
        await expect(total).toContainText(known ? coverage : 'الإجمالي غير متاح');
        await expect(faculty.getByText(coverage, { exact: false })).toHaveCount(2);
        await expect(faculty).toContainText('متوسط اكتمال المعروض');
        await expect(kpis.nth(1)).toContainText('ضمن المعروض');
        const complete = controls.getByRole('button', { name: /مكتمل/ });
        await expect(complete).toContainText('25');
        await complete.click();
        await expect(page.locator('.qlt-curriculum-status')).toContainText('25 من 25');
        await expect(page.locator('.qlt-curriculum-status')).toContainText('المقرّرات المعروضة');
        await expect(rows).toHaveCount(25);
      });
    }
  });
}
