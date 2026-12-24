import { test, expect } from './fixtures/e2e';
import { ENROLLMENTS, STUDENT_DASHBOARD } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

for (const width of [390, 1440]) {
  test(`the week view keeps recurring classes across month boundaries at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    // Sunday 29 March 2026; the anchored week includes Wednesday 1 April.
    await page.clock.setFixedTime(Date.parse('2026-03-29T10:00:00Z'));
    const sunday = ENROLLMENTS[0]!;
    const wednesday = ENROLLMENTS[1]!;
    const wednesdayName = 'حصة الأربعاء الأسبوعية';
    await installStatefulApi(page, [
      {
        method: 'GET', pattern: '**/api/v1/enrollments/me',
        fulfill: async ({ route }) => statefulOk(route, [sunday, {
          ...wednesday,
          offering: {
            ...wednesday.offering,
            course: { ...wednesday.offering.course, name: wednesdayName },
            schedule: [{ id: 'fixture-wednesday', dayOfWeek: 3, startTime: '11:00', endTime: '12:00', room: 'قاعة B1' }],
          },
        }]),
      },
      {
        method: 'GET', pattern: '**/api/v1/me/dashboard',
        fulfill: async ({ route }) => statefulOk(route, {
          ...STUDENT_DASHBOARD, agenda: { classes: [], assignments: [], live: [] },
        }),
      },
      { method: 'GET', pattern: '**/api/v1/exams/me*', fulfill: async ({ route }) => statefulOk(route, []) },
    ]);
    await page.goto('/student/calendar');
    await page.getByRole('tab', { name: 'أسبوع' }).click();
    const week = page.getByRole('tabpanel');
    const summaryCount = page.getByRole('group', { name: 'ملخّص التقويم' })
      .locator('.sg-kpi').filter({ hasText: 'مواعيد في الأسبوع المعروض' }).locator('.sg-kpi-value');
    const sundayLink = week.getByRole('link', { name: new RegExp(sunday.offering.course.name) });
    const wednesdayLink = week.getByRole('link', { name: new RegExp(wednesdayName) });
    const wednesdayDay = week.locator('.cal-wday').filter({ has: page.getByText('الأربعاء', { exact: true }) });
    await expect(sundayLink).toBeVisible();
    await expect(wednesdayDay.locator('.cal-wday-num')).toHaveText('1');
    await expect(wednesdayLink).toBeVisible({ timeout: 4000 });
    await expect(wednesdayLink).toHaveAttribute('href', `/student/courses/${wednesday.offering.id}`);
    await expect(wednesdayDay.getByText('لا مواعيد', { exact: true })).toHaveCount(0);
    await expect(summaryCount).toHaveText('2');
    await page.getByRole('button', { name: 'الأسبوع التالي' }).click();
    await expect(wednesdayDay.locator('.cal-wday-num')).toHaveText('8');
    await expect(wednesdayLink).toBeVisible();
    await expect(sundayLink).toBeVisible();
    await expect(summaryCount).toHaveText('2');
    await page.getByRole('button', { name: 'الأسبوع السابق' }).click();
    await expect(wednesdayDay.locator('.cal-wday-num')).toHaveText('1');
    await expect(summaryCount).toHaveText('2');
    await page.getByRole('tab', { name: 'شهر' }).click();
    await expect(page.getByRole('group', { name: 'تقويم مارس 2026' })).toBeVisible();
    await page.getByRole('button', { name: 'الشهر التالي' }).click();
    await expect(page.getByRole('group', { name: 'تقويم أبريل 2026' })).toBeVisible();
    await page.getByRole('tab', { name: 'أسبوع' }).click();
    await expect(sundayLink).toBeVisible();
    await expect(wednesdayLink).toBeVisible();
    await expect(summaryCount).toHaveText('2');
  });
}
