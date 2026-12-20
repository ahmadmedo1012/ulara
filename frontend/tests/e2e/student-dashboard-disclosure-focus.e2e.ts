import { test, expect } from './fixtures/e2e';

const WIDTHS = [360, 390, 430, 768, 1280, 1440];

test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

for (const theme of ['light', 'dark'] as const) {
  test.describe(`dashboard grade disclosure · ${theme}`, () => {
    test.use({ themeSeed: theme, colorScheme: theme, viewport: { width: 360, height: 844 } });

    test('keyboard ring stays inside the clipping frame at every viewport', async ({ page }, testInfo) => {
      await page.goto('/student/dashboard', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const summary = page.locator('details.dash-disclosure > summary');
      const details = page.locator('details.dash-disclosure');
      await expect(summary).toBeVisible();
      await expect(details).toHaveJSProperty('open', true);

      for (let tab = 0; tab < 100; tab++) {
        if (await summary.evaluate((el) => el === document.activeElement)) break;
        await page.keyboard.press('Tab');
      }
      await expect(summary).toBeFocused();

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        await summary.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await expect(summary).toBeFocused();
        const ring = await summary.evaluate((el) => {
          const frame = el.parentElement!;
          const cls = getComputedStyle(el);
          const outlineWidth = parseFloat(cls.outlineWidth);
          const outward = outlineWidth + parseFloat(cls.outlineOffset);
          const button = el.getBoundingClientRect();
          const rect = frame.getBoundingClientRect();
          const left = rect.left + frame.clientLeft;
          const top = rect.top + frame.clientTop;
          return {
            focusVisible: el.matches(':focus-visible'),
            outline: cls.outlineStyle,
            outlineWidth,
            outward,
            clearance: Math.min(
              button.left - outward - left,
              left + frame.clientWidth - button.right - outward,
              button.top - outward - top,
              top + frame.clientHeight - button.bottom - outward,
            ),
          };
        });
        const context = `${width}px ${theme}`;
        expect(ring.focusVisible, context).toBe(true);
        expect(ring.outline, context).toBe('solid');
        expect(ring.outlineWidth, context).toBeGreaterThanOrEqual(2);
        expect(ring.outward, context).toBeLessThanOrEqual(0);
        // CSS pixel rounding at a fractional ancestor border can differ by <1px.
        expect(ring.clearance, context).toBeGreaterThanOrEqual(-0.5);
        if (width === 360 || width === 1280) {
          await page.screenshot({ path: testInfo.outputPath(`grade-disclosure-focus-${width}.png`) });
        }
      }

      await page.keyboard.press('Enter');
      await expect(details).toHaveJSProperty('open', false);
      await expect(summary).toBeFocused();
      await page.keyboard.press('Space');
      await expect(details).toHaveJSProperty('open', true);
    });
  });
}
