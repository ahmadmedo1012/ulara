import type { Locator } from '@playwright/test';
import sharp from 'sharp';
import { test, expect } from './fixtures/e2e';
import { OFFERING_ID } from './fixtures/api-fixtures';

async function expectPaintedRing(region: Locator, screenshot?: string) {
  await expect(region).toHaveAttribute('tabindex', '0');
  await region.focus();
  await expect(region).toBeFocused();
  await expect(region).toHaveCSS('outline-style', 'solid');
  await expect(region).toHaveCSS('outline-offset', '-3px');
  await expect(region).toHaveCSS('overflow-x', 'auto');
  const color = await region.evaluate((el) => getComputedStyle(el).outlineColor);
  const rgb = color.match(/\d+/g)?.map(Number);
  expect(rgb).toHaveLength(3);
  const pixels = await region.screenshot(screenshot ? { path: screenshot } : {});
  const { data, info } = await sharp(pixels).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const hasColor = (x: number, y: number) => {
    const at = (y * width + x) * channels;
    return rgb!.every((c, i) => Math.abs(data[at + i]! - c) <= 5);
  };
  // Sample the middle of both sides and the bottom, away from rounded
  // corners. The old positive offset left none of this paint in the box.
  for (const edge of ['left', 'right', 'bottom'] as const) {
    const painted = [0, 1, 2, 3, 4].some((inset) => {
      const horizontal = edge === 'bottom';
      const cross = horizontal ? height - 1 - inset : edge === 'left' ? inset : width - 1 - inset;
      const length = horizontal ? width : height;
      return [0.35, 0.5, 0.65].every((ratio) => {
        const along = Math.floor(length * ratio);
        return horizontal ? hasColor(along, cross) : hasColor(cross, along);
      });
    });
    expect(painted, `${edge} of ${await region.getAttribute('aria-label')} is painted`).toBe(true);
  }
}

for (const [width, theme] of [[360, 'dark'], [390, 'light']] as const) {
  test.describe(`${width}px RTL ${theme}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: theme, viewport: { width, height: 844 }, reducedMotion: 'reduce' });

    test('course index and detail sheet outlines survive clipping', async ({ page }) => {
      await page.goto('/student/courses');
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.keyboard.press('Tab');
      const courses = page.getByRole('region', { name: 'قائمة المقرّرات المسجّلة' });
      await expectPaintedRing(courses);
      await page.goto(`/student/courses/${OFFERING_ID}`);
      await page.keyboard.press('Tab');
      const lectures = page.getByRole('region', { name: 'قائمة محاضرات المقرر' });
      await expectPaintedRing(lectures, process.env.SHEET_SHOTS ? `${process.env.SHEET_SHOTS}/sheet-ring-${width}-${theme}.png` : undefined);
      await expectPaintedRing(page.getByRole('region', { name: 'قائمة واجبات المقرر' }));
      // Force a wider table in the fixture and use the region's native
      // keyboard scrolling. The inset rule must not mask the overflow.
      await lectures.locator('table').evaluate((table) => { table.style.minInlineSize = '680px'; });
      await lectures.focus();
      await page.keyboard.press('ArrowLeft');
      await expect.poll(() => lectures.evaluate((el) => el.scrollLeft)).toBeLessThan(0);
      await expect(lectures).toBeFocused();
    });
  });
}


test.describe('sheet focus under forced colors', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', viewport: { width: 390, height: 844 }, forcedColors: 'active', reducedMotion: 'reduce' });

  test('the high-contrast outline fits inside the scroll region', async ({ page }) => {
    await page.goto(`/student/courses/${OFFERING_ID}`);
    await page.keyboard.press('Tab');
    const lectures = page.getByRole('region', { name: 'قائمة محاضرات المقرر' });
    await lectures.focus();
    await expect(lectures).toBeFocused();
    await expect(lectures).toHaveCSS('outline-style', 'solid');
    await expect(lectures).toHaveCSS('outline-width', '3px');
    await expect(lectures).toHaveCSS('outline-offset', '-3px');
  });
});
