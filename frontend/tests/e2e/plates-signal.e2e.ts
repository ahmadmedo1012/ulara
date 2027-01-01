import { test, expect } from './fixtures/e2e';

/* The showcase forces a palette with data-art-theme; it must carry the same signal as the product. */
test.use({ e2eRole: 'guest', reducedMotion: 'reduce' });

test('showcase plates paint Petrol on light and Lime on dark', async ({ page }) => {
  await page.goto('/__plates');
  for (const [theme, colour] of [['light', 'rgb(5, 36, 36)'], ['dark', 'rgb(171, 255, 2)']] as const) {
    await page.locator(`[data-ctl="theme-${theme}"]`).click();
    const plate = page.locator(`.mk-r359[data-art-theme="${theme}"]`).first();
    await expect.poll(() => plate.evaluate((el) => {
      const probe = el.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'rect'));
      probe.style.fill = 'var(--r359-sig)';
      const fill = getComputedStyle(probe).fill;
      probe.remove();
      return fill;
    })).toBe(colour);
  }
});
