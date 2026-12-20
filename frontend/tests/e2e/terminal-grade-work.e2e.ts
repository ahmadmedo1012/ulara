import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { ME_RESULTS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.describe('personal academic results', () => {
  test.use({ e2eRole: 'STUDENT', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('a missing grade is shown as ungraded while a recorded zero remains a score', async ({ page }) => {
    const [scoredCourse, ungradedCourse] = ME_RESULTS.courses;
    if (!scoredCourse || !ungradedCourse) throw new Error('This test needs two fixture courses');
    await installStatefulApi(page, [{
      method: 'GET', pattern: '**/me/results',
      fulfill: ({ route }) => statefulOk(route, {
        ...ME_RESULTS,
        courses: ME_RESULTS.courses.map((course, index) => ({ ...course, gradePct: index === 0 ? 0 : null })),
      }),
    }]);
    await page.goto(ROUTES.studentResults);
    const graded = page.getByRole('progressbar', { name: `درجة مقرّر ${scoredCourse.courseName}` });
    await expect(graded).toHaveAttribute('aria-valuenow', '0');
    await expect(page.getByRole('progressbar', { name: `درجة مقرّر ${ungradedCourse.courseName}` })).toHaveCount(0);
    await expect(page.getByText('لم تُرصد درجة', { exact: true })).toBeVisible();
  });

  test('the exact course results precede chart interpretation and retain print', async ({ page }) => {
    await page.goto(ROUTES.studentResults);
    const details = page.getByRole('heading', { name: 'تفصيل النتائج' });
    const chart = page.getByRole('heading', { name: 'درجاتك حسب المقرّر' });
    await expect(details).toBeVisible();
    const detailsY = (await details.boundingBox())!.y;
    expect(detailsY).toBeLessThan((await page.locator('.results-summary').boundingBox())!.y);
    expect(detailsY).toBeLessThan((await chart.boundingBox())!.y);
    await expect(page.getByRole('button', { name: 'طباعة', exact: true })).toBeEnabled();
  });
});

test.describe('teacher gradebook', () => {
  test.use({ e2eRole: 'TEACHER', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('the roster and entry lead, with the existing form jump intact', async ({ page }) => {
    await page.goto(ROUTES.teacherGrades);
    const entry = page.locator('#grade-entry');
    await expect(entry).toBeVisible();
    const summary = page.getByRole('region', { name: 'ملخّص درجات الشعبة' });
    expect((await entry.boundingBox())!.y).toBeLessThan((await summary.boundingBox())!.y);
    await page.getByRole('link', { name: 'إدخال الدرجات', exact: true }).click();
    await expect(page).toHaveURL(/#grade-entry$/);
    await expect(entry).toBeInViewport();
  });
});
