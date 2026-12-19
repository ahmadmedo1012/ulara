import { test, expect } from './fixtures/e2e';

const FILTERS = ['الكل', 'قيد التقدّم', 'مكتملة', 'تحتاج متابعة'];

test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

for (const width of [360, 390, 430]) {
  for (const theme of ['light', 'dark'] as const) {
    test.describe(`${width}px ${theme}`, () => {
      test.use({ viewport: { width, height: 844 }, themeSeed: theme, colorScheme: theme });

      test('course filters show full labels and uncut keyboard focus in RTL', async ({ page }, testInfo) => {
        await page.goto('/student/courses', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const group = page.getByRole('group', { name: 'تصفية المقرّرات حسب الحالة' });
        const buttons = group.getByRole('button');
        await expect(buttons).toHaveCount(FILTERS.length);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        const measure = (button: HTMLElement, includeOutline: boolean) => {
          const rect = button.getBoundingClientRect();
          const style = getComputedStyle(button);
          const ring = includeOutline ? parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset) : 0;
          let clipLeft = 0;
          let clipRight = document.documentElement.clientWidth;
          let clipTop = 0;
          let clipBottom = document.documentElement.clientHeight;
          for (let node = button.parentElement; node; node = node.parentElement) {
            const cs = getComputedStyle(node);
            const bounds = node.getBoundingClientRect();
            if (cs.overflowX !== 'visible') {
              clipLeft = Math.max(clipLeft, bounds.left + node.clientLeft);
              clipRight = Math.min(clipRight, bounds.left + node.clientLeft + node.clientWidth);
            }
            if (cs.overflowY !== 'visible') {
              clipTop = Math.max(clipTop, bounds.top + node.clientTop);
              clipBottom = Math.min(clipBottom, bounds.top + node.clientTop + node.clientHeight);
            }
          }
          const label = button.querySelector('.courses-filter-label') ?? button.firstChild!;
          const range = document.createRange();
          range.selectNodeContents(label);
          const glyphs = Array.from(range.getClientRects());
          const count = button.querySelector('.courses-filter-count')!.getBoundingClientRect();
          const visibleInButton = (piece: DOMRect) => (
            piece.width > 0 && piece.left >= rect.left && piece.right <= rect.right &&
            piece.top >= rect.top && piece.bottom <= rect.bottom
          );
          return {
            width: rect.width,
            height: rect.height,
            focusVisible: button.matches(':focus-visible'),
            outline: style.outlineStyle,
            outlineWidth: parseFloat(style.outlineWidth),
            ring,
            labelsAndCountFit: glyphs.length > 0 && glyphs.every(visibleInButton) && visibleInButton(count),
            horizontalClearance: Math.min(rect.left - ring - clipLeft, clipRight - rect.right - ring),
            verticalClearance: Math.min(rect.top - ring - clipTop, clipBottom - rect.bottom - ring),
          };
        };

        await group.scrollIntoViewIfNeeded();
        for (let i = 0; i < FILTERS.length; i++) {
          const button = buttons.nth(i);
          await expect(button).toHaveAccessibleName(FILTERS[i]!);
          const metrics = await button.evaluate(measure, false);
          expect(metrics.width).toBeGreaterThanOrEqual(44);
          expect(metrics.height).toBeGreaterThanOrEqual(44);
          expect(metrics.horizontalClearance, FILTERS[i]).toBeGreaterThanOrEqual(0);
          expect(metrics.labelsAndCountFit, FILTERS[i]).toBe(true);
        }

        // Enter the group the same way as a keyboard user, without focusing it by script.
        for (let tab = 0; tab < 80; tab++) {
          if (await buttons.first().evaluate((el) => el === document.activeElement)) break;
          await page.keyboard.press('Tab');
        }
        for (let i = 0; i < FILTERS.length; i++) {
          const button = buttons.nth(i);
          await expect(button).toBeFocused();
          const metrics = await button.evaluate(measure, true);
          expect(metrics.focusVisible, FILTERS[i]).toBe(true);
          expect(metrics.outline, FILTERS[i]).toBe('solid');
          expect(metrics.outlineWidth, FILTERS[i]).toBeGreaterThan(0);
          expect(metrics.horizontalClearance, FILTERS[i]).toBeGreaterThanOrEqual(0);
          expect(metrics.verticalClearance, FILTERS[i]).toBeGreaterThanOrEqual(0);
          if (i < FILTERS.length - 1) await page.keyboard.press('Tab');
        }
        await page.screenshot({ path: testInfo.outputPath('course-filters-keyboard.png') });
        await page.keyboard.press('Enter');
        await expect(buttons.last()).toHaveAttribute('aria-pressed', 'true');
        await expect(buttons.first()).toHaveAttribute('aria-pressed', 'false');
      });
    });
  }
}
