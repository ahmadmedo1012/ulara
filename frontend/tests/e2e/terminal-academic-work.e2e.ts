import { ROUTES } from '../../src/lib/routes';
import { OFFERING_ID } from './fixtures/api-fixtures';
import { test, expect } from './fixtures/e2e';

test.describe('student operational surfaces', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('readings on the course list do not use the warning gradient', async ({ page }) => {
    await page.goto(ROUTES.studentCourses);
    const meter = page.locator('.r319s-coursebar-fill').first();
    await expect(meter).toHaveCSS('background-image', 'none');
  });

  test('course sections are directly reachable without changing the course', async ({ page }) => {
    await page.goto(`${ROUTES.studentCourses}/${OFFERING_ID}`);
    await expect(page.locator('.r305c-continue')).toHaveCSS('border-inline-start-color', 'rgb(171, 255, 2)');
    const links = page.getByRole('navigation', { name: 'أقسام المقرّر' });
    await expect(links.getByRole('link')).toHaveCount(4);
    await links.getByRole('link', { name: 'الواجبات', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/student/courses/${OFFERING_ID}#course-assignments$`));
    await expect(page.getByRole('region', { name: 'واجبات المقرر', exact: true })).toBeInViewport();
  });
});

test.describe('teacher operational surfaces', () => {
  test.use({ e2eRole: 'TEACHER', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('roll call keeps four equal-height targets and marks attendance', async ({ page }) => {
    await page.goto(ROUTES.teacherAttendance);
    const row = page.locator('.tpg-att-row').first();
    const states = row.getByRole('button');
    await expect(states).toHaveCount(4);
    const bounds = await states.evaluateAll((els) => els.map((el) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, height: rect.height, top: rect.top };
    }));
    expect(bounds.every(({ width, height, top }) => width >= 44 && height >= 44 && top === bounds[0]?.top)).toBe(true);
    const late = row.getByRole('button', { name: 'متأخّر' });
    await late.press('Enter');
    await expect(late).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'حفظ السجلّ' })).toBeEnabled();
  });
});
