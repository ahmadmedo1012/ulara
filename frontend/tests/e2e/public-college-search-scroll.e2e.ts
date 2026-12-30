import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

const position = (el: Locator) => el.evaluate(node => ({ y: scrollY, top: node.getBoundingClientRect().top }));
const afterPaint = (el: Locator) => el.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
const placeholder = 'ابحث بالاسم أو المدينة الظاهرة…';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`college search and clear stay where the reader is at ${width}px`, async ({ page }) => {
    // P20 retired the drawing above the search, so a short viewport is what
    // makes the reader scroll before typing. The hold checks are unchanged.
    await page.setViewportSize({ width, height: 560 });
    await page.goto('/capabilities');
    await page.getByRole('main').getByRole('link', { name: 'كيف تُبنى الكليات' }).click();
    await expect(page).toHaveURL(/\/colleges$/);
    const input = page.getByPlaceholder(placeholder);
    await expect(input).toBeVisible();
    await input.evaluate(node => node.scrollIntoView({ block: 'center' }));
    await afterPaint(input);
    const before = await position(input);
    expect(before.y).toBeGreaterThan(50);
    await input.fill('Engineering');
    await expect(page).toHaveURL(/\/colleges\?q=Engineering$/);
    const results = page.locator('a[href^="/colleges/clg_"]');
    await expect(results).toHaveCount(1);
    await afterPaint(input);
    const after = await position(input);
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
    await expect(input).toBeFocused();
    await expect(results.first()).toBeInViewport();
    if (process.env.ULARA_PUBLIC_WAVE5_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE5_CAPTURES}/gallery-search-${width}.png` });
    }

    await page.getByRole('button', { name: 'إعادة تعيين', exact: true }).click();
    await expect(page).toHaveURL(/\/colleges$/);
    await expect(input).toHaveValue('');
    await expect(results).toHaveCount(3);
    await afterPaint(input);
    expect(Math.abs((await position(input)).y - after.y)).toBeLessThanOrEqual(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/capabilities$/, { timeout: 5_000 });
  });
}

test('a bookmarked filter still loads and survives going to a detail and back', async ({ page }) => {
  await page.goto('/colleges?q=Engineering');
  const search = page.getByPlaceholder(placeholder);
  await expect(search).toHaveValue('Engineering');
  const result = page.locator('a[href="/colleges/clg_e2e_eng"]');
  await result.click();
  await expect(page).toHaveURL(/\/colleges\/clg_e2e_eng$/);
  await page.locator('main').getByRole('link', { name: 'الكليات', exact: true }).press('Enter');
  await expect(page).toHaveURL(/\/colleges\?q=Engineering$/);
  await expect(search).toHaveValue('Engineering');
  await expect(page.locator('a[href^="/colleges/clg_"]')).toHaveCount(1);
});
