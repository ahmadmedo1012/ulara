/**
 * route-mark.e2e.ts — the live brand mark plays on client-side page
 * transitions (not only first load), stays long enough to read, does not
 * block input, and is absent under reduced motion.
 */
import { test, expect } from './fixtures/qa';

test.use({ viewport: { width: 390, height: 844 } });

async function seed(page: import('@playwright/test').Page) {
  await page.addInitScript(() => sessionStorage.removeItem('ulara-intro-skip'));
}

test('the mark shows on a route change and then leaves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seed(page);
  await page.goto('/');
  await expect(page.locator('.mdk-splash')).toHaveCount(0, { timeout: 8000 });
  await page.locator('.w369-nav-burger').click();
  const t0 = Date.now();
  await page.locator('.w369-mobile-menu').getByRole('link', { name: 'تسجيل الدخول' }).click();
  const mark = page.locator('.mdk-route-mark');
  await expect(mark).toBeVisible();
  expect(await mark.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  await expect(mark).toHaveCount(0, { timeout: 3000 });
  expect(Date.now() - t0, 'visible long enough to read').toBeGreaterThanOrEqual(500);
});

test('reduced motion: no route mark', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page);
  await page.goto('/');
  await page.waitForSelector('.w369-nav-burger');
  await page.locator('.w369-nav-burger').click();
  await page.locator('.w369-mobile-menu').getByRole('link', { name: 'تسجيل الدخول' }).click();
  await page.waitForURL(/auth/);
  await expect(page.locator('.mdk-route-mark')).toHaveCount(0);
});
