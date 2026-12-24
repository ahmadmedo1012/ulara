import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`page-heading action shows focus only for the keyboard at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/help');
    const cap = page.getByRole('main').getByRole('link', { name: 'سجلّ القدرات', exact: true });
    const captures = process.env.ULARA_PUBLIC_WAVE4_CAPTURES;
    await expect(cap).toBeVisible();
    await page.mouse.move(2, 2);
    const outlinePaint = () => cap.evaluate(el => {
      const style = getComputedStyle(el);
      return { outlineDrawn: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0, shadow: style.boxShadow };
    });
    const idlePaint = await outlinePaint();
    if (captures) await page.screenshot({ path: `${captures}/hero-focus-idle-${width}.png` });

    // Keep the document open while the real pointer gives the link focus.
    await cap.evaluate(el => el.addEventListener('click', event => event.preventDefault(), { once: true }));
    await cap.click();
    await expect(cap).toBeFocused();
    await page.mouse.move(2, 2);
    expect(await cap.evaluate(el => el.matches(':focus-visible'))).toBe(false);
    expect(await outlinePaint()).toEqual(idlePaint);
    if (captures) await page.screenshot({ path: `${captures}/hero-focus-pointer-${width}.png` });

    await page.reload();
    await expect(cap).toBeVisible();
    for (let i = 0; i < 20 && !(await cap.evaluate(el => el === document.activeElement)); i += 1) {
      await page.keyboard.press('Tab');
    }
    await expect(cap).toBeFocused();
    expect(await cap.evaluate(el => el.matches(':focus-visible'))).toBe(true);
    await expect(cap).toHaveCSS('outline-style', 'solid', { timeout: 3_000 });
    await expect(cap).toHaveCSS('outline-width', '2px');
    if (captures) await page.screenshot({ path: `${captures}/hero-focus-keyboard-${width}.png` });
    await page.keyboard.press('Tab');
    const contact = page.getByRole('main').getByRole('link', { name: 'قناة التواصل', exact: true }).first();
    await expect(cap).not.toBeFocused();
    await expect(contact).toBeFocused();
    await expect(contact).toHaveCSS('outline-style', 'solid');
  });
}

test('the terminal-ledger hero retains its own focus ring', async ({ page }) => {
  await page.goto('/capabilities');
  const action = page.locator('.p369-head-actions').getByRole('link', { name: 'كيف تُبنى الكليات' });
  await action.focus();
  await expect(action).toHaveCSS('outline-style', 'solid');
  await expect(action).toHaveCSS('outline-offset', '3px');
});
