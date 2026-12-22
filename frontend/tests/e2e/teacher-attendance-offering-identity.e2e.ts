import { ROUTES } from '../../src/lib/routes';
import { OFFERING_STUDENTS, TEACHER_OFFERINGS } from './fixtures/api-fixtures';
import { test, expect } from './fixtures/e2e';
import { ok } from './fixtures/mock-transport';

const original = TEACHER_OFFERINGS[0]!;
// The same course and teacher can teach in different terms. The code and
// title alone cannot tell these two offerings apart in the closed picker.
const first = { ...original, _count: { ...original._count, enrollments: 1 } };
const second = { ...first, id: 'offr_e2e_algorithms_autumn', term: '2026-خريف' };
const firstStudent = OFFERING_STUDENTS[0]!;
const secondStudent = OFFERING_STUDENTS[1]!;

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`attendance offering identity, ${themeSeed}`, () => {
    test.use({ e2eRole: 'TEACHER', themeSeed, viewport: { width: 320, height: 844 }, reducedMotion: 'reduce' });

    test('confirms the selected term and matching roster without saving', async ({ page }) => {
      await page.route('**/api/v1/teacher/me/offerings', (route) => route.fulfill({ json: ok([first, second]) }));
      await page.route('**/api/v1/teacher/offerings/*/students', (route) => {
        const id = new URL(route.request().url()).pathname.split('/').at(-2);
        if (id === first.id) return route.fulfill({ json: ok([firstStudent]) });
        if (id === second.id) return route.fulfill({ json: ok([secondStudent]) });
        return route.fallback();
      });
      const writes: string[] = [];
      await page.route('**/api/v1/teacher/offerings/*/attendance', (route) => {
        const method = route.request().method();
        if (method === 'GET') return route.fallback();
        writes.push(method);
        return route.abort();
      });

      await page.goto(ROUTES.teacherAttendance);
      const picker = page.getByRole('combobox', { name: 'المقرّر', exact: true });
      const save = page.getByRole('button', { name: 'حفظ السجلّ' });
      const roster = page.locator('.tpg-att-row');
      const identity = page.locator('.form-field').filter({ has: picker }).locator('.form-field-hint');
      await expect(picker).toHaveValue(first.id);
      await expect(picker).toHaveAccessibleDescription(`المحدَّد: ${first.course.code} · ${first.term}`);
      await expect(identity).toBeInViewport({ ratio: 1 });
      await expect(identity.locator('bdi')).toHaveText([first.course.code, first.term]);
      await expect(roster).toHaveCount(1);
      await expect(roster.first()).toContainText(firstStudent.name);
      await expect(save).toBeEnabled();

      await picker.selectOption(second.id);
      await expect(picker).toHaveValue(second.id);
      await expect(picker).toHaveAccessibleDescription(`المحدَّد: ${second.course.code} · ${second.term}`);
      await expect(identity).toBeInViewport({ ratio: 1 });
      await expect(identity.locator('bdi')).toHaveText([second.course.code, second.term]);
      await expect(roster).toHaveCount(1);
      await expect(roster.first()).toContainText(secondStudent.name);
      await expect(roster.first()).not.toContainText(firstStudent.name);
      await expect(save).toBeEnabled();
      expect(writes).toEqual([]);
    });
  });
}
