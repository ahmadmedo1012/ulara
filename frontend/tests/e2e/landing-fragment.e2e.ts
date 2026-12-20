import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'guest', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

for (const anchor of ['product', 'pillars', 'journey', 'stage', 'institutions', 'faq']) {
  test(`a cold #${anchor} link reaches a real visible section`, async ({ page }) => {
    await page.goto(`/#${anchor}`);
    await expect(page.locator(`#${anchor}`)).toBeInViewport();
  });
}

test('a menu section link closes the dialog and reaches the visible target', async ({ page }) => {
  await page.goto('/#product');
  await expect(page.locator('#product')).toBeInViewport();
  await page.getByRole('button', { name: 'فتح القائمة' }).click();
  const menu = page.getByRole('dialog', { name: 'أُلارا' });
  await menu.locator('summary').filter({ hasText: 'المزايا' }).click();
  await menu.getByRole('link', { name: 'خطوات العمل' }).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/#journey$/);
  await expect(page.locator('#journey')).toBeInViewport();
});

test('the footer returns to the real #top target', async ({ page }) => {
  await page.goto('/#top');
  await expect(page.locator('#top #hero')).toBeInViewport();
  await page.goto('/#faq');
  const back = page.getByRole('contentinfo').getByRole('link', { name: 'إلى الأعلى' });
  await back.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await back.click();
  await expect(page).toHaveURL(/\/#top$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThanOrEqual(1);
  await expect(page.locator('#top #hero')).toBeInViewport();
});

test.describe('fixed paper bands in dark mode', () => {
  test.use({ themeSeed: 'dark' });
  test('light-band headings retain petrol ink', async ({ page }) => {
    await page.goto('/#stage');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const headings = page.locator('[data-terminal-surface="light"] h2[data-terminal-reveal]');
    await expect(headings.first()).toBeAttached();
    expect(await headings.count()).toBeGreaterThanOrEqual(4);
    for (const heading of await headings.all()) {
      await expect(heading).toHaveCSS('color', 'rgb(5, 36, 36)');
    }
  });
});
