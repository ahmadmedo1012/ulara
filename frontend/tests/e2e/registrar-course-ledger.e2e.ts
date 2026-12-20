import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`registrar course ledger, ${themeSeed}`, () => {
    test.use({ e2eRole: 'ADMIN', themeSeed, reducedMotion: 'reduce' });

    test('all course facts and actions fit the register at each supported width', async ({ page }) => {
      await page.goto(ROUTES.adminCourses);
      const region = page.getByRole('region', { name: 'جدول سجلّ المقرّرات' });
      const row = region.getByRole('row').filter({ hasText: 'CS-201' });
      await expect(row).toBeVisible();
      const actions = row.getByRole('button');
      await expect(actions).toHaveCount(3);
      for (const [width, height] of [[390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
        const cells = row.getByRole('cell');
        await expect(cells).toHaveCount(width <= 1024 ? 6 : 8);
        await expect(row).toContainText('مقدمة في الخوارزميات');
        await expect(row).toContainText('قسم علوم الحاسوب');
        await expect(row).toContainText('420');
        await expect(cells.filter({ hasText: /^14$/ })).toHaveCount(1);
        await expect(cells.filter({ hasText: /^3$/ }).first()).toBeVisible();
        await expect.poll(() => region.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await expect.poll(() => page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await expect.poll(() => actions.evaluateAll((buttons) => {
          const host = buttons[0]!.closest('.sg-sheet-wrap')!.getBoundingClientRect();
          const rects = buttons.map((action) => action.getBoundingClientRect());
          return rects.every((rect, index) => {
            const action = buttons[index]!;
            return rect.width >= 44 && rect.height >= 44 && action.scrollWidth <= action.clientWidth + 1
              && rect.left >= host.left - 1 && rect.right <= host.right + 1
              && rects.slice(index + 1).every((other) => rect.right <= other.left || other.right <= rect.left
                || rect.bottom <= other.top || other.bottom <= rect.top);
          });
        }), { message: `all three 44px actions fit without overlap at ${width}px` }).toBe(true);
      }
    });
  });
}

test.describe('registrar tablet row actions', () => {
  test.use({ e2eRole: 'ADMIN', viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });

  test('each course action opens its existing dialog without a write', async ({ page }) => {
    await page.goto(ROUTES.adminCourses);
    const row = page.getByRole('row').filter({ hasText: 'CS-201' });
    const edit = row.getByRole('button', { name: 'تعديل مقدمة في الخوارزميات' });
    await edit.click();
    await expect(page.getByRole('dialog', { name: 'تعديل المقرّر' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const section = row.getByRole('button', { name: 'فتح شعبة لمقرّر مقدمة في الخوارزميات' });
    await section.focus();
    await expect(section).toBeFocused();
    await page.keyboard.press('Enter');
    const offering = page.getByRole('dialog', { name: 'فتح شعبة' });
    await expect(offering).toBeVisible();
    await expect(offering.getByRole('button', { name: 'فتح الشعبة' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(offering).toHaveCount(0);

    await row.getByRole('button', { name: 'حذف مقدمة في الخوارزميات' }).click();
    const deletion = page.getByRole('dialog', { name: 'حذف المقرّر' });
    await expect(deletion).toBeVisible();
    await deletion.getByRole('button', { name: 'إلغاء' }).click();
    await expect(deletion).toHaveCount(0);
    await expect(row).toBeVisible();
  });
});
