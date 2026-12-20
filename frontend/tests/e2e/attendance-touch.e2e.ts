import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

for (const theme of ['light', 'dark'] as const) {
  test.describe(`mobile roll call in ${theme}`, () => {
    test.use({ e2eRole: 'TEACHER', themeSeed: theme, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

    test('the first row accepts a center tap after scroll and remains keyboard reachable', async ({ page, context }) => {
      // The authenticated fixture has a desktop default context. Enable actual
      // touchscreen dispatch on this page without changing the shared fixture.
      const touch = await context.newCDPSession(page);
      await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      await page.goto(ROUTES.teacherAttendance);
      const firstRow = page.locator('.tpg-att-row').first();
      const late = firstRow.getByRole('button', { name: 'متأخّر' });
      const absent = firstRow.getByRole('button', { name: 'غائب' });
      const summary = page.locator('.tpg-att-summary');
      await expect(late).toHaveAttribute('aria-pressed', 'false');
      await expect(summary).toBeVisible();
      expect(await page.evaluate(() => navigator.maxTouchPoints)).toBeGreaterThan(0);

      // Place the first-row target in the zone the count pill formerly occupied.
      // Do not use locator.tap(), which may auto-scroll away from the overlap.
      const targetTop = await late.evaluate((button) => {
        const summary = document.querySelector('.tpg-att-summary')!;
        const parent = (el: Element | null): Element | null => {
          if (!el || el === document.documentElement) return document.scrollingElement;
          return /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight
            ? el
            : parent(el.parentElement);
        };
        const scroller = parent(button.parentElement)!;
        const scrollportTop = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top + scroller.clientTop;
        const top = scrollportTop + Number.parseFloat(getComputedStyle(summary).insetBlockStart) + 22;
        scroller.scrollTop += button.getBoundingClientRect().top - top;
        return top;
      });
      await expect.poll(async () => (await late.boundingBox())?.y).toBeCloseTo(targetTop, 0);

      const geometry = await late.evaluate((button) => {
        const rect = button.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        return { x, y, hit: button.contains(document.elementFromPoint(x, y)) };
      });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: geometry.x, y: geometry.y }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect(geometry.hit).toBe(true);
      await expect(late).toHaveAttribute('aria-pressed', 'true');
      await expect(summary.locator('[data-tone="warning"] .tpg-att-summary-value')).toHaveText(/[1١]/);

      // Walk from the start of the page with ordinary Tab, then mark from the keyboard.
      await page.reload();
      await expect(absent).toBeVisible();
      for (let i = 0; i < 60 && !(await absent.evaluate((button) => button === document.activeElement)); i++) {
        await page.keyboard.press('Tab');
      }
      await expect(absent).toBeFocused();
      await expect(absent).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Space');
      await expect(absent).toHaveAttribute('aria-pressed', 'true');
      await expect(summary.locator('[data-tone="danger"] .tpg-att-summary-value')).toHaveText(/[1١]/);
      await expect(page.getByRole('button', { name: 'حفظ السجلّ' })).toBeEnabled();
    });
  });
}
