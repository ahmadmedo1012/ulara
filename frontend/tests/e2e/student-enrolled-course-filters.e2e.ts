import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`enrolled course filters, ${themeSeed}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed, reducedMotion: 'reduce' });

    test('four full filter labels and the enrolled course facts stay readable', async ({ page }) => {
      await page.goto(ROUTES.studentCourses);
      const filter = page.getByRole('group', { name: 'تصفية المقرّرات حسب الحالة' });
      const buttons = filter.getByRole('button');
      await expect(buttons).toHaveCount(4);
      const row = page.getByRole('row').filter({ hasText: 'مقدمة في الخوارزميات' });
      const meta = row.locator('.courses-enrollment-meta');
      await expect(meta).toContainText('محاضرتان');
      for (const [width, height] of [[390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
        await expect.poll(() => buttons.evaluateAll((items) => {
          const rail = items[0]!.closest('.pf-filterbar')!.getBoundingClientRect();
          return items.every((item) => {
            const box = item.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(item.querySelector('.courses-filter-label')!);
            const text = range.getBoundingClientRect();
            return box.width >= 44 && box.height >= 44 && box.left >= rail.left - 1 && box.right <= rail.right + 1
              && text.width > 0 && text.left >= box.left && text.right <= box.right;
          });
        }), { message: `every filter label and target fits at ${width}px` }).toBe(true);
        if (width <= 640) {
          await expect(meta).toHaveCSS('white-space', 'normal');
          await expect.poll(() => meta.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
        } else {
          await expect(meta).toHaveCSS('white-space', 'nowrap');
        }
        await expect(meta).toContainText('CS-201');
        await expect(meta).toContainText('ليلى الفيتوري');
        await expect(row.getByRole('meter')).toHaveAttribute('aria-valuenow', '62');
        await expect.poll(() => page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
    });
  });
}

test.describe('student phone filter interaction', () => {
  test.use({ e2eRole: 'STUDENT', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('keyboard can select the fourth filter, then continue the real course', async ({ page }) => {
    await page.goto(ROUTES.studentCourses);
    const filter = page.getByRole('group', { name: 'تصفية المقرّرات حسب الحالة' });
    const all = filter.getByRole('button', { name: 'الكل' });
    await all.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    const attention = filter.getByRole('button', { name: 'تحتاج متابعة' });
    await expect(attention).toBeFocused();
    await page.keyboard.press('Space');
    await expect(attention).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('لا توجد مقرّرات في هذا التصنيف')).toBeVisible();
    await filter.getByRole('button', { name: 'مكتملة' }).click();
    await expect(page.getByRole('meter')).toHaveCount(1);
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
    await all.click();
    const course = page.getByRole('row').filter({ hasText: 'مقدمة في الخوارزميات' });
    const resume = course.getByRole('link', { name: 'تابع' });
    await expect(resume).toHaveAttribute('href', `${ROUTES.studentCourses}/offr_e2e_algorithms`);
    await resume.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${ROUTES.studentCourses}/offr_e2e_algorithms$`));
  });
});
