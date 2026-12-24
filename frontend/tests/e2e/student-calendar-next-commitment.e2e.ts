import { test, expect } from './fixtures/e2e';
import { ENROLLMENTS, FIXED_NOW, STUDENT_DASHBOARD } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

for (const width of [390, 1440]) {
  test(`calendar next commitment is in the future and independent of month browsing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    // Fixture clock: Sunday 15 March 2026 at 12:00 in Tripoli.
    const morning = ENROLLMENTS[0]!;
    const afternoon = ENROLLMENTS[1]!;
    const earlyName = 'محاضرة الصباح المنتهية';
    const lateName = 'محاضرة المساء القادمة';
    await installStatefulApi(page, [
      {
        method: 'GET', pattern: '**/api/v1/enrollments/me',
        fulfill: async ({ route }) => statefulOk(route, [
          { ...morning, offering: { ...morning.offering, course: { ...morning.offering.course, name: earlyName } } },
          {
            ...afternoon,
            offering: {
              ...afternoon.offering,
              course: { ...afternoon.offering.course, name: lateName },
              schedule: [{ id: 'late-class', dayOfWeek: 0, startTime: '15:00', endTime: '16:30', room: 'قاعة B1' }],
            },
          },
        ]),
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
    const next = page.getByRole('link', { name: `الحدث التالي: ${lateName}` });
    await expect(next).toBeVisible({ timeout: 4000 });
    await expect(next.locator('.cal-next-when')).toContainText('اليوم');
    await expect(next.locator('.cal-next-when')).toContainText('15:00');
    await expect(next).toHaveAttribute('href', `/student/courses/${afternoon.offering.id}`);
    // Today remains a historical view as well: the earlier class is not erased.
    await expect(page.getByRole('tabpanel').getByRole('link', { name: new RegExp(earlyName) })).toBeVisible();
    await page.getByRole('button', { name: 'الشهر التالي' }).click();
    await expect(page.getByRole('button', { name: 'العودة إلى اليوم' })).toBeVisible();
    await expect(next.locator('.cal-next-when')).toContainText('اليوم');
    await expect(next.locator('.cal-next-when')).toContainText('15:00');
    await page.clock.setFixedTime(FIXED_NOW + (3 * 60 + 1) * 60_000);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    const following = page.getByRole('link', { name: `الحدث التالي: ${earlyName}` });
    await expect(following.locator('.cal-next-when')).toContainText('09:00');
    await expect(following.locator('.cal-next-when')).not.toContainText('اليوم');
  });
}
