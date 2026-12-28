import { expect, test, type Locator } from '@playwright/test';

/** WCAG 2.4.11: the pinned estimate bar never sits on the focused calculator control. */
const overlap = (control: Locator) => control.evaluate((el: HTMLElement) => {
  const a = (el.closest('.terminal-estimate-scenarios label') ?? el).getBoundingClientRect();
  const b = document.querySelector('.terminal-estimate-glance')!.getBoundingClientRect();
  return Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
});
const focusAt = (control: Locator, block: 'center' | 'end') => control.evaluate((el: HTMLElement, at) => {
  el.scrollIntoView({ block: at, behavior: 'instant' });
  el.focus({ preventScroll: true });
}, block);

for (const view of [
  { width: 320, height: 568, zoom: true },
  { width: 390, height: 844, zoom: true },
  { width: 390, height: 420, zoom: true },
  { width: 390, height: 420, zoom: false },
]) {
  test(`the estimate bar leaves the focused control clear at ${view.width}x${view.height}${view.zoom ? ' with 200% text' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto('/#calculator');
    if (view.zoom) await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const calculator = page.locator('#calculator');
    const weeks = calculator.getByRole('textbox', { name: 'أسابيع الفصل' });
    const scenario = calculator.getByRole('radio').last();
    for (const control of [weeks, scenario]) {
      await control.evaluate((el: HTMLElement) => el.blur());
      await focusAt(control, 'end');
      await expect(control).toBeFocused();
      await expect.poll(() => overlap(control)).toBe(0);
    }
  });
}

test('the estimate bar stays pinned while the focused field is above it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#calculator');
  const calculator = page.locator('#calculator');
  await focusAt(calculator.getByRole('textbox', { name: 'أسابيع الفصل' }), 'center');
  await expect(calculator.locator('.terminal-estimate-glance')).toHaveCSS('position', 'sticky');
});

test('at 200% text the bar settles: repeated scroll events do not flip it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#calculator');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const weeks = page.locator('#calculator').getByRole('textbox', { name: 'أسابيع الفصل' });
  await weeks.focus();
  const flips = await weeks.evaluate(async (el: HTMLElement) => {
    const bar = document.querySelector<HTMLElement>('.terminal-estimate-glance')!;
    const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const found: number[] = [];
    // Walk the field across the bar's top edge and hold still at each spot.
    for (let gap = -40; gap <= 40; gap += 4) {
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().bottom - window.innerHeight + bar.offsetHeight + gap, behavior: 'instant' });
      await frame();
      const states = new Set<string>();
      for (let i = 0; i < 4; i++) { window.dispatchEvent(new Event('scroll')); await frame(); states.add(getComputedStyle(bar).position); }
      if (states.size > 1) found.push(gap);
    }
    return found;
  });
  expect(flips).toEqual([]);
});
