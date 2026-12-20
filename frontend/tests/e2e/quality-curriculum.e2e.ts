import { test, expect } from './fixtures/e2e';
import { QUALITY_CURRICULUM } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

// Pin three different tiers, including the 40% partial threshold.
const syllabus = QUALITY_CURRICULUM[0]!.departments[0]!.courses[0]!;
const curriculum = [{
  ...QUALITY_CURRICULUM[0]!,
  departments: [{
    ...QUALITY_CURRICULUM[0]!.departments[0]!,
    courses: [
      syllabus,
      { ...syllabus, id: 'curriculum-partial', name: 'قواعد البيانات', code: 'CS-210', offerings: [], _count: { offerings: 0, concepts: 10 } },
      { ...syllabus, id: 'curriculum-late', name: 'هندسة البرمجيات', code: 'CS-305', offerings: [], _count: { offerings: 0, concepts: 5 } },
    ],
  }],
}];

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`مراجعة المناهج · ${themeSeed}`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

    test('تمييز المستوى يحافظ على قراءة جميع المقرّرات', async ({ page }) => {
      await installStatefulApi(page, [{
        method: 'GET',
        pattern: '**/api/v1/quality/curriculum',
        fulfill: async ({ route }) => statefulOk(route, curriculum),
      }]);
      await page.goto('/quality/curriculum');
      const controls = page.getByRole('group', { name: 'تمييز المقرّرات بحسب اكتمال المحتوى' });
      const status = page.locator('.qlt-curriculum-status');
      const rows = page.locator('.qlt-course-row');
      const matches = page.locator('.qlt-course-row[data-match="true"]');
      await expect(rows).toHaveCount(3);
      await expect(matches).toHaveCount(0);

      await page.addScriptTag({ path: '../node_modules/axe-core/axe.min.js' });
      for (const [label, code, percentage] of [
        ['مكتمل', 'CS-201', '100٪'], ['جزئي', 'CS-210', '40٪'], ['متأخر', 'CS-305', '20٪'],
      ] as const) {
        const control = controls.getByRole('button', { name: new RegExp(label) });
        await control.focus();
        await control.press('Space');
        await expect(control).toHaveAttribute('aria-pressed', 'true');
        await expect(status).toContainText('1 من 3');
        await expect(matches).toHaveCount(1);
        await expect(matches).toContainText(code);
        await expect(matches).toContainText(percentage);
        await expect(rows).toHaveCount(3);
        for (const row of await rows.all()) await expect(row).toHaveCSS('opacity', '1');
        const contrastViolations = await page.evaluate(async () => {
          const axe = (window as unknown as { axe: typeof import('axe-core') }).axe;
          const result = await axe.run('.qlt-course-rows', { runOnly: ['color-contrast'] });
          return result.violations.map((violation) => violation.nodes.map((node) => node.failureSummary));
        });
        expect(contrastViolations).toEqual([]);
      }

      const all = controls.getByRole('button', { name: /الكل/ });
      await all.click();
      await expect(all).toHaveAttribute('aria-pressed', 'true');
      await expect(matches).toHaveCount(0);
      await expect(rows).toHaveCount(3);
    });
  });
}
