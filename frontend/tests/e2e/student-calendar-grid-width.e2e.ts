import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`student calendar month columns, ${themeSeed}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed, reducedMotion: 'reduce', viewport: { width: 320, height: 844 } });

    test('keeps seven aligned weekdays and 42 dates across widths', async ({ page }) => {
      await page.goto(ROUTES.studentCalendar);
      const rail = page.locator('.cal-month-scroll');
      const labels = rail.locator('.cal-dow');
      const dates = rail.getByRole('button');
      const hint = page.getByText('مرّر أفقياً لعرض بقية أيام الأسبوع');
      await expect(labels).toHaveText(WEEKDAYS);
      await expect(dates).toHaveCount(42);
      await expect(dates.nth(6)).toHaveAccessibleName(/السبت/);
      await expect(rail.locator('.cal-detail, .cal-legend, .cal-nav-btn')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'الشهر السابق' })).toBeVisible();

      for (const width of [320, 360, 390, 1440]) {
        await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
        await expect.poll(() => rail.evaluate((node) => {
          const labels = [...node.querySelectorAll('.cal-dow')].map((e) => e.getBoundingClientRect());
          const cells = [...node.querySelectorAll('.cal-cell')].map((e) => e.getBoundingClientRect());
          return {
            rootOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            railOverflow: node.scrollWidth - node.clientWidth > 1,
            verticalOverflow: node.scrollHeight - node.clientHeight > 1,
            fullTouchTargets: cells.every((r) => r.width >= 43.99 && r.height >= 43.99),
            aligned: cells.every((r, i) => {
              const label = labels[i % 7];
              return label !== undefined && Math.abs(r.left - label.left) < 1 && Math.abs(r.right - label.right) < 1;
            }),
          };
        })).toEqual({ rootOverflow: 0, railOverflow: width === 320, verticalOverflow: false, fullTouchTargets: true, aligned: true });
        if (width === 320) await expect(hint).toBeVisible();
        else await expect(hint).toBeHidden();
      }
    });

    // Start the input journey at its real viewport rather than focusing while
    // the shell is still reflowing from the desktop geometry check above.
    test('keeps both RTL edges reachable by keyboard and touch at 320px', async ({ page, context }) => {
      await page.goto(ROUTES.studentCalendar);
      const rail = page.locator('.cal-month-scroll');
      const dates = rail.getByRole('button');
      await expect(dates).toHaveCount(42);
      await dates.first().focus();
      await expect(dates.first()).toBeInViewport({ ratio: 0.98 });
      const start = await rail.evaluate((node) => node.scrollLeft);
      for (let column = 1; column < 7; column++) await page.keyboard.press('Tab');
      await expect(dates.nth(6)).toBeFocused();
      await expect(dates.nth(6)).toBeInViewport({ ratio: 0.98 });
      await expect.poll(() => rail.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        const label = node.querySelectorAll('.cal-dow')[6]?.getBoundingClientRect();
        const date = node.querySelectorAll('.cal-cell')[6]?.getBoundingClientRect();
        return Boolean(label && date && label.left >= rect.left - 1 && date.left >= rect.left - 1 && date.right <= rect.right + 1
          && Math.abs(date.left - label.left) < 1);
      })).toBe(true);
      expect(Math.abs(await rail.evaluate((node) => node.scrollLeft) - start)).toBeGreaterThan(1);
      await page.keyboard.press('Space');
      await expect(dates.nth(6)).toHaveAttribute('aria-pressed', 'true');
      await dates.first().focus();
      await expect(dates.first()).toBeInViewport({ ratio: 0.98 });
      expect(Math.abs(start)).toBeLessThanOrEqual(1);
      await expect.poll(async () => Math.abs(await rail.evaluate((node) => node.scrollLeft))).toBeLessThanOrEqual(1);

      // Use touch input, not an assigned scrollLeft, to prove the rail can
      // be moved by a phone user. From the RTL start, swipe to the right.
      const touch = await context.newCDPSession(page);
      await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      const box = (await dates.nth(2).boundingBox())!;
      const x = Math.round(box.x + box.width / 2);
      const y = Math.round(box.y + box.height / 2);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (const step of [15, 35, 55, 75]) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + step, y }] });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => rail.evaluate((node) => {
        const date = node.querySelectorAll('.cal-cell')[6]?.getBoundingClientRect();
        return Boolean(date && date.left >= node.getBoundingClientRect().left);
      })).toBe(true);
      await expect(dates.nth(6)).toHaveAttribute('aria-pressed', 'true');
    });
  });
}
