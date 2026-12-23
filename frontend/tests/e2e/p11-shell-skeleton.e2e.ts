import { test, expect } from './fixtures/e2e';

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test.describe(`P11 authenticated shell loading (${reducedMotion})`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', viewport: { width: 320, height: 760 }, reducedMotion });

    test('keeps loading visible without running a shimmer on the solid shell surface', async ({ page }) => {
      let release!: () => void;
      const held = new Promise<void>(resolve => { release = resolve; });
      let dashboardRequested = false;
      await page.route(url => url.pathname === '/api/v1/me/dashboard', async route => {
        dashboardRequested = true;
        await held;
        await route.fallback();
      });
      const skeletons = page.locator('.has-shell .skeleton');
      try {
        await page.goto('/student/dashboard', { waitUntil: 'domcontentloaded' });
        await expect.poll(() => dashboardRequested).toBe(true);
        await expect(skeletons.first()).toBeVisible();
        await expect.poll(() => skeletons.evaluateAll(elements => elements.length > 0 && elements.every(el => {
          const style = getComputedStyle(el);
          return style.backgroundImage === 'none' && style.animationName === 'none';
        })), { message: 'flat, visible shell placeholders have no animation' }).toBe(true);
      } finally {
        release();
      }
      await expect(skeletons).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'لوحة التحكم', exact: true })).toBeVisible();
    });
  });
}

test.describe('P11 standalone public loading', () => {
  test.use({ e2eRole: 'guest', themeSeed: 'light', reducedMotion: 'no-preference' });

  test('preserves the visible public shimmer outside the authenticated shell', async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(url => url.pathname === '/api/v1/colleges', async route => {
      await held;
      await route.fallback();
    });
    const gallery = page.locator('.gallery-skeleton .skeleton');
    try {
      await page.goto('/colleges', { waitUntil: 'domcontentloaded' });
      await expect(gallery.first()).toBeVisible();
      await expect(gallery.first()).toHaveCSS('animation-name', 'w-shimmer');
      await expect(gallery.first()).toHaveCSS('background-image', /gradient/);
    } finally {
      release();
    }
    await expect(gallery).toHaveCount(0);
  });
});
