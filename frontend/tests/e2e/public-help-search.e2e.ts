import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });

for (const width of [320, 1100]) {
  test(`the help shortcut hint stays outside RTL input text at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto('/help');
    const search = page.getByRole('searchbox', { name: 'ابحث في الأسئلة الشائعة' });
    await expect(search).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const geometry = await search.evaluate((input) => {
      const bounds = input.getBoundingClientRect();
      const style = getComputedStyle(input);
      const hint = input.parentElement!.querySelector('.r405-help-kbd')!.getBoundingClientRect();
      const textLeft = bounds.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
      return { direction: style.direction, hintRight: hint.right, textLeft };
    });
    expect(geometry.direction).toBe('rtl');
    expect(geometry.hintRight).toBeLessThanOrEqual(geometry.textLeft);
  });
}

test('the help search shortcut works with either keyboard layout', async ({ page }) => {
  await page.goto('/help');
  const search = page.getByRole('searchbox', { name: 'ابحث في الأسئلة الشائعة' });
  await expect(search).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(search).toBeFocused();
  await search.blur();
  const prevented = await page.evaluate(() => {
    const key = new KeyboardEvent('keydown', {
      key: 'ن', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true,
    });
    document.dispatchEvent(key);
    return key.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await expect(search).toBeFocused();
});
