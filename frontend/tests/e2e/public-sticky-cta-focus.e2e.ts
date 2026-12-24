import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`Tab brings the iOS download fully into view at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/app');
    const ipa = page.getByRole('link', { name: 'تنزيل IPA' });
    const sticky = page.locator('.sticky-cta');
    // Use sequential keyboard scrolling, not locator.focus or click: both
    // bypass the native Tab path which used to seat the link under the bar.
    for (let n = 0; n < 30 && !(await ipa.evaluate(el => el === document.activeElement)); n++) {
      await page.keyboard.press('Tab');
    }
    await expect(ipa).toBeFocused();
    if (width === 390) await expect(sticky).toBeVisible();
    else await expect(sticky).toBeHidden();
    await expect.poll(() => ipa.evaluate(el => {
      const button = el.getBoundingClientRect();
      const bar = document.querySelector('.sticky-cta')?.getBoundingClientRect();
      const hit = document.elementFromPoint(button.left + button.width / 2, button.bottom - 2);
      return {
        focusVisible: el.matches(':focus-visible'),
        clearance: (bar?.height ? bar.top : innerHeight) - button.bottom,
        bottomIsClickable: el.contains(hit),
      };
    })).toEqual({ focusVisible: true, clearance: expect.any(Number), bottomIsClickable: true });
    const clearance = (width === 390 ? (await sticky.boundingBox())!.y : 844)
      - await ipa.evaluate(el => el.getBoundingClientRect().bottom);
    expect(clearance).toBeGreaterThanOrEqual(6);
    if (process.env.ULARA_PUBLIC_WAVE8_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE8_CAPTURES}/sticky-focus-${width}.png` });
    }
  });
}
