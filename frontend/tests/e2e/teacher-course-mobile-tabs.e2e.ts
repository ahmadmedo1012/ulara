import { test, expect } from './fixtures/e2e';

const course = '/teacher/intelligence/offr_e2e_algorithms';
const labels = ['الطلاب وتقييم المخاطر', 'مساعد المنهج', 'إدارة المنهج'];

for (const width of [320, 390, 430]) {
  test.describe(`Teacher course workspace at ${width}px`, () => {
    test.use({ e2eRole: 'TEACHER', viewport: { width, height: 844 }, hasTouch: true });

    test('every course tab is directly readable and tappable without a sideways gesture', async ({ page }) => {
      await page.goto(course);
      await expect(page.getByRole('heading', { name: 'مقدمة في الخوارزميات' })).toBeVisible();
      const strip = page.getByRole('tablist');
      const tabs = strip.getByRole('tab');
      await expect(tabs).toHaveText(labels);
      await page.evaluate(() => document.fonts.ready);
      // Vertical scroll only: Playwright's actionability scroll on a tab
      // could otherwise move the horizontal strip and hide the regression.
      await strip.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
      const layout = await strip.evaluate((node) => {
        const rail = node.getBoundingClientRect();
        return {
          sideScroll: node.scrollWidth - node.clientWidth,
          pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
          tabs: Array.from(node.querySelectorAll('button'), (button) => {
            const r = button.getBoundingClientRect();
            const x = r.left + r.width / 2;
            const y = r.top + r.height / 2;
            return { x, y, usable: r.width >= 44 && r.height >= 44 && r.left >= rail.left - 1 && r.right <= rail.right + 1 && button.contains(document.elementFromPoint(x, y)) };
          }),
        };
      });
      expect(layout.sideScroll).toBeLessThanOrEqual(1);
      expect(layout.pageOverflow).toBeLessThanOrEqual(1);
      expect(layout.tabs.map((tab) => tab.usable)).toEqual([true, true, true]);
      const authoring = layout.tabs[2]!;
      await page.touchscreen.tap(authoring.x, authoring.y);
      await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('button', { name: 'محاضرة جديدة' })).toBeVisible();
      await expect(page.getByText('الخوارزميات الجشعة', { exact: true })).toBeVisible();

      await tabs.nth(2).focus();
      await page.keyboard.press('Home');
      await expect(tabs.nth(0)).toBeFocused();
      await expect(page.getByRole('heading', { name: 'قائمة الطلاب. تحليل لحظي' })).toBeVisible();
      await page.keyboard.press('ArrowLeft');
      await expect(tabs.nth(1)).toBeFocused();
      await expect(page.getByRole('heading', { name: 'اقتراح هيكل منهج (نسخة أولى)' })).toBeVisible();
      await page.keyboard.press('End');
      await expect(tabs.nth(2)).toBeFocused();
      await expect(page.getByRole('button', { name: 'محاضرة جديدة' })).toBeVisible();
    });
  });
}

test.describe('Teacher desktop course workspace', () => {
  test.use({ e2eRole: 'TEACHER', viewport: { width: 1440, height: 900 } });

  test('the three existing navigation tabs still share one line', async ({ page }) => {
    await page.goto(course);
    const tabs = page.getByRole('tablist').getByRole('tab');
    await expect(tabs).toHaveText(labels);
    await page.evaluate(() => document.fonts.ready);
    const rows = await tabs.evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(new Set(rows).size).toBe(1);
  });
});
