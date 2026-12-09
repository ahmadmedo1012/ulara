/* r402 LIFE-merge re-pin: `/` mounts WorldLanding. The behaviour under
 * test is unchanged — a COLD section fragment reaches its target, and a
 * menu section link scrolls after the sheet closes — only the surface's
 * real seats changed: #product/#pillars/#journey/#institutions/#faq
 * (the r369 #roles/#story seats retired with the old shell), the trigger
 * is .w2-menu-btn and the sheet is .w2-menu. */
import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'guest', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('a cold section link and a subsequent section link reach their visible targets', async ({ page }) => {
  await page.goto('/#product');
  await expect(page.locator('#product')).toBeInViewport();
  await page.locator('.w2-menu-btn').click();
  await page.locator('.w2-menu').getByRole('link', { name: 'كيف تبدأ' }).click();
  await expect(page).toHaveURL(/\/#journey$/);
  await expect(page.locator('#journey')).toBeInViewport();
});
