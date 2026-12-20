import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`student calendar priority, ${themeSeed}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

    test('the real commitment and month navigation precede the supporting counts at all required sizes', async ({ page }) => {
      await page.goto(ROUTES.studentCalendar);
      const next = page.getByRole('link', { name: 'الحدث التالي: مقدمة في الخوارزميات' });
      const tabs = page.getByRole('tablist', { name: 'أوضاع التقويم' });
      const summary = page.getByRole('group', { name: 'ملخّص التقويم' });
      const calendar = page.locator('main #cal-mode-panel');
      const previous = page.getByRole('button', { name: 'الشهر السابق' });
      await expect(next).toHaveAttribute('href', /^\/student\/courses\/[^/]+$/);
      await expect(page.getByRole('link', { name: 'التزامات اليوم' })).toHaveAttribute('href', ROUTES.studentDashboard);
      await expect(summary.getByText('مقرّرات مسجّلة هذا الفصل')).toBeVisible();
      await expect(summary.getByText('مواعيد في الشهر المعروض')).toBeVisible();
      await expect(calendar.locator('.cal-cell')).toHaveCount(42);
      for (const [width, height] of [[390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
        await expect(async () => {
          const [nextBox, tabsBox, monthControl, calendarBox, counts] = await Promise.all([next.boundingBox(), tabs.boundingBox(), previous.boundingBox(), calendar.boundingBox(), summary.boundingBox()]);
          const firstFold = await page.evaluate(() => {
            const nav = document.querySelector<HTMLElement>('.bottom-nav');
            return nav && nav.offsetHeight ? nav.getBoundingClientRect().top : innerHeight;
          });
          expect(nextBox!.y).toBeLessThan(tabsBox!.y);
          expect(tabsBox!.y).toBeLessThan(calendarBox!.y);
          expect(calendarBox!.y).toBeLessThan(counts!.y);
          expect(nextBox!.y + nextBox!.height).toBeLessThan(firstFold);
          expect(monthControl!.y + monthControl!.height).toBeLessThan(firstFold);
          expect(await page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        }).toPass();
      }
      const agenda = tabs.getByRole('tab', { name: 'أجندة' });
      await tabs.getByRole('tab', { name: 'شهر' }).focus();
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      await expect(agenda).toHaveAttribute('aria-selected', 'true');
      await expect(summary.getByText('مواعيد في الأجندة')).toBeVisible();
      const destination = (await next.getAttribute('href'))!;
      await next.focus();
      await page.keyboard.press('Enter');
      await expect.poll(() => new URL(page.url()).pathname).toBe(destination);
    });
  });
}
