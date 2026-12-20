import { test, expect } from './fixtures/e2e';

const sizes = [{ width: 320, height: 740 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }];

test.describe('reduced-motion landing first paint', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const viewport of sizes) {
    test(`the first static canvas slot uses the final root scale at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      // Sample the first rendered frame rather than waiting for the
      // eventual CSS value, which was already correct before this fix.
      await page.addInitScript(() => {
        const capture = () => {
          const slot = document.querySelector('.tl-hero-still');
          const html = document.documentElement;
          const height = slot?.getBoundingClientRect().height ?? 0;
          if (!html || !height) {
            requestAnimationFrame(capture);
            return;
          }
          html.setAttribute('data-test-first-hero-root-size', getComputedStyle(html).fontSize);
          html.setAttribute('data-test-first-hero-slot-height', String(Math.round(height)));
        };
        requestAnimationFrame(capture);
      });
      await page.goto('/');
      const html = page.locator('html');
      await expect(html).toHaveAttribute('data-test-first-hero-root-size', /px$/);
      await expect(html).toHaveCSS('transition-property', 'none');
      await page.evaluate(() => document.fonts.ready);
      const live = await page.locator('.tl-hero-still').first().evaluate(slot => ({
        rootSize: getComputedStyle(document.documentElement).fontSize,
        slotHeight: Math.round(slot.getBoundingClientRect().height),
      }));
      expect(await html.getAttribute('data-test-first-hero-root-size')).toBe(live.rootSize);
      expect(Number(await html.getAttribute('data-test-first-hero-slot-height'))).toBe(live.slotHeight);
      await expect(page.locator('.tl-hero-still:visible')).toHaveCount(3);
    });
  }
});
