import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

const views = [
  { name: 'desktop', width: 1440, height: 900, theme: 'light', motion: 'no-preference' },
  { name: 'phone', width: 390, height: 844, theme: 'dark', motion: 'reduce' },
  { name: 'wide phone', width: 430, height: 932, theme: 'light', motion: 'no-preference' },
] as const;

for (const view of views) {
  test.describe(`student work first: ${view.name}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: view.theme, viewport: { width: view.width, height: view.height }, reducedMotion: view.motion });

    test('the actual day and next action precede term reporting', async ({ page }) => {
      await page.goto(ROUTES.studentDashboard);
      await expect(page.getByRole('heading', { level: 1, name: 'لوحة التحكم' })).toBeVisible();
      const range = page.locator('.dline-range');
      await expect(range).toBeVisible();
      const before = await range.inputValue();
      await range.press('End');
      expect(await range.inputValue()).not.toBe(before);

      const timeline = page.locator('.dline');
      const resume = page.getByRole('region', { name: 'الخطوة التعليمية التالية' });
      const term = page.getByRole('region', { name: 'الفصل الدراسي' });
      await expect(resume).toBeAttached();
      const [dayBox, resumeBox, termBox] = await Promise.all([timeline.boundingBox(), resume.boundingBox(), term.boundingBox()]);
      expect(dayBox!.y).toBeLessThan(resumeBox!.y);
      expect(resumeBox!.y).toBeLessThan(termBox!.y);
      const fill = term.locator('.r319s-ruler-fill');
      await expect(fill).toHaveCSS('background-image', 'none');
      await expect(fill).toHaveCSS('background-color', view.theme === 'light' ? 'rgb(5, 36, 36)' : 'rgb(171, 255, 2)');
      expect(await page.locator('html').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    });
  });

  test.describe(`teacher work first: ${view.name}`, () => {
    test.use({ e2eRole: 'TEACHER', themeSeed: view.theme, viewport: { width: view.width, height: view.height }, reducedMotion: view.motion });

    test('real teaching tools lead into queues, then summary metrics', async ({ page }) => {
      await page.goto(ROUTES.teacherDashboard);
      await expect(page.getByRole('heading', { level: 1, name: 'لوحة الأستاذ' })).toBeVisible();
      const shortcuts = page.getByRole('navigation', { name: 'أدوات التدريس' });
      await expect(shortcuts.getByRole('link', { name: 'الحضور والغياب' })).toHaveAttribute('href', ROUTES.teacherAttendance);
      await expect(shortcuts.getByRole('link', { name: 'الملفات التعليمية' })).toHaveAttribute('href', ROUTES.teacherMaterials);
      await expect(shortcuts.getByRole('link', { name: 'درجات الطلاب' })).toHaveAttribute('href', ROUTES.teacherGrades);
      const grading = page.getByRole('region', { name: 'طابور التصحيح' });
      const schedule = page.getByRole('region', { name: 'محاضرات اليوم' });
      await expect(grading).toBeAttached();
      await expect(schedule).toBeAttached();
      const ongoing = schedule.locator('.pf-today-urgency.now');
      await expect(ongoing).toHaveCSS('background-color', view.theme === 'light' ? 'rgb(5, 36, 36)' : 'rgb(171, 255, 2)');
      const [gradeBox, scheduleBox, summaryBox] = await Promise.all([grading.boundingBox(), schedule.boundingBox(), page.locator('.teacher-overview').boundingBox()]);
      expect(gradeBox!.y).toBeLessThan(summaryBox!.y);
      expect(scheduleBox!.y).toBeLessThan(summaryBox!.y);
      expect(await page.locator('html').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    });
  });
}
