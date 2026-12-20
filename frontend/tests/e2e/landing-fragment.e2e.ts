import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'guest', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

for (const anchor of ['product', 'pillars', 'journey', 'institutions', 'faq']) {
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
