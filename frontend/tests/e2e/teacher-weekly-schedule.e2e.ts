import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { TEACHER_OFFERINGS } from './fixtures/api-fixtures';
import { ok } from './fixtures/mock-transport';

const longName = 'النمذجة التطبيقية وتصميم البنى الحسابية الموزعة وتحليل الأداء في الأنظمة متعددة المستويات';
const longRoom = 'قاعة المحاكاة والحوسبة المتقدّمة في المبنى الأكاديمي الثاني';
for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`teacher weekly schedule, ${themeSeed}`, () => {
    test.use({ e2eRole: 'TEACHER', themeSeed, reducedMotion: 'reduce' });

    test('full course and room, a single Arabic day count, real times and today marker', async ({ page }) => {
      const first = TEACHER_OFFERINGS[0]!;
      const slot = first.schedule[0]!;
      await page.route('**/teacher/me/offerings', async (route) => route.fulfill({ json: ok([
        { ...first, course: { ...first.course, name: longName }, schedule: [
          { ...slot, room: longRoom },
          { ...slot, id: 'sch_e2e_added', startTime: '14:15', endTime: '15:45', room: null },
          first.schedule[1]!,
        ] },
        TEACHER_OFFERINGS[1]!,
      ]) }));
      await page.goto(ROUTES.teacherSchedule);
      const today = page.getByRole('region', { name: 'الأحد', exact: true });
      await expect(today).toHaveAttribute('aria-current', 'date');
      await expect(today.getByText('محاضرتان', { exact: true })).toBeVisible();
      await expect(today.locator('.tpg-day-count')).toHaveText('محاضرتان');
      await expect(page.getByRole('region', { name: 'الاثنين', exact: true }).locator('.tpg-day-count')).toHaveText('محاضرة واحدة');
      await expect(page.locator('.teacher-timetable [aria-current=date]')).toHaveCount(1);
      const lectures = today.locator('.tpg-lecture');
      await expect(lectures).toHaveCount(2);
      await expect(lectures.first().locator('time').first()).toHaveAttribute('datetime', '10:00');
      await expect(lectures.last().locator('time').first()).toHaveAttribute('datetime', '14:15');
      const course = lectures.first().getByText(longName, { exact: true });
      const room = lectures.first().getByText(longRoom, { exact: true });
      await expect(lectures.first()).toContainText('128 طالباً');
      await expect(lectures.first()).toContainText('CS-201');
      await expect(lectures.last()).toContainText(first.room!);
      for (const [width, height] of [[390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
        await expect.poll(() => course.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
        await expect.poll(() => room.evaluate((el) => {
          const cell = el.closest('.tpg-lecture')!.getBoundingClientRect();
          return [...el.getClientRects()].every((line) => line.left >= cell.left && line.right <= cell.right);
        })).toBe(true);
        await expect.poll(() => lectures.first().evaluate((el) => {
          const time = el.querySelector('.tpg-lecture-time')!.getBoundingClientRect();
          const code = el.querySelector('.tpg-lecture-code')!.getBoundingClientRect();
          return time.left > code.right;
        })).toBe(true);
        await expect.poll(() => page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
    });
  });
}

test.describe('teacher phone timetable action', () => {
  test.use({ e2eRole: 'TEACHER', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('keyboard can go from the timetable to the unchanged attendance route', async ({ page }) => {
    await page.goto(ROUTES.teacherSchedule);
    const attendance = page.getByRole('link', { name: 'تسجيل حضور اليوم' });
    await expect(attendance).toHaveAttribute('href', ROUTES.teacherAttendance);
    await attendance.focus();
    await expect(attendance).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${ROUTES.teacherAttendance}$`));
  });
});
