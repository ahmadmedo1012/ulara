/**
 * route-mark.e2e.ts — the live brand mark plays on client-side page
 * transitions (not only first load), stays long enough to read, does not
 * block input, and is absent under reduced motion.
 *
 * r402 LIFE-merge re-pin: the route-change vehicle is the world header's
 * primary CTA (.w2-header-cta → /auth/register), not the retired r369
 * menu's login row — the world menu is sections-only by the funnel
 * contract (zero auth routes in the sheet), so it cannot be the vehicle.
 * Every assertion is unchanged.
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
  // Startup retains an inert splash seat to prevent a layout shift.
  await expect.poll(() => page.evaluate(() => {
    const splash = document.querySelector('.mdk-splash');
    return splash ? getComputedStyle(splash).pointerEvents !== 'none' : false;
  }), { timeout: 8000, message: 'The initial splash does not intercept the route click' }).toBe(false);
  await page.locator('.w2-header-cta').click();
  const t0 = Date.now();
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
  await page.waitForSelector('.w2-header-cta');
  await page.locator('.w2-header-cta').click();
  await page.waitForURL(/auth/);
  await expect(page.locator('.mdk-route-mark')).toHaveCount(0);
});
