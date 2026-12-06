/**
 * Per-chapter T2 proof: all eighteen chapters render through the live WebGL2
 * path. The spec uses the app's own deterministic time (`?t=1.2`), which holds
 * a stable frame instead of letting the frame-pacing monitor adapt; each
 * chapter then paints its own frame, and that paint is observable as
 * `data-chapter-painted`. For every chapter the canvas is a real, sized WebGL2
 * context and the T2 program has painted that chapter's beat.
 */
import { expect, test } from '@playwright/test';

test('all eighteen chapters render through the live T2 WebGL2 path', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?seed=397&t=1.2');

  const root = page.locator('.exp-root');
  await expect(root).toBeVisible({ timeout: 10000 });
  await expect(root).toHaveAttribute('data-tier', 'T2', { timeout: 10000 });

  const dots = page.locator('.exp-gold-rail .exp-rail-dot');
  await expect(dots).toHaveCount(18);

  for (let i = 0; i < 18; i += 1) {
    await dots.nth(i).click();
    await expect(root).toHaveAttribute('data-chapter', String(i));

    /* the T2 program painted THIS chapter's beat, not the previous one */
    await expect(root).toHaveAttribute('data-chapter-painted', String(i));

    const scene = await root.getAttribute('data-scene');
    expect(scene === 'engraved' || scene === 'dye').toBe(true);

    await expect(page.locator('.exp-canvas')).toHaveCount(1);
    const gl = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.exp-canvas');
      const context = canvas?.getContext('webgl2');
      return canvas && context
        ? { ok: true, width: canvas.width, height: canvas.height }
        : { ok: false, width: 0, height: 0 };
    });
    expect(gl.ok).toBe(true);
    expect(gl.width).toBeGreaterThan(0);
    expect(gl.height).toBeGreaterThan(0);
    expect(Number((await root.getAttribute('data-scene-frames')) ?? 0)).toBeGreaterThan(0);
  }
});
