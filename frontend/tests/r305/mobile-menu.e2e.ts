/**
 * mobile-menu.e2e.ts — the phone menu opens in view wherever the page is
 * scrolled. Regression: the scroll lock put overflow:hidden on html AND
 * body, which made the sticky header stick to a non-scrolling body, so
 * opening the menu mid-page or at the end left it far off-screen until the
 * visitor scrolled back to the top. Also pins the smooth drop (it animates
 * in, it does not pop) and that it closes cleanly.
 *
 * r402 LIFE-merge re-pin: `/` mounts WorldLanding — the trigger is
 * .w2-menu-btn, the sheet is .w2-menu (a fixed full-viewport dialog,
 * sections-only by the funnel contract) and the bar is .w2-header. The
 * assertions keep their strength: the bar stays pinned, the sheet lands
 * inside the viewport wherever the page was scrolled, its rows are
 * reachable, closing restores the offset, and the arrival is animated.
 */
import { test, expect } from './fixtures/qa';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

for (const where of ['top', 'middle', 'bottom'] as const) {
  test(`menu opens in view when scrolled to the ${where}`, async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.w2-menu-btn');
    await page.evaluate(() => new Promise((r) => setTimeout(r, 600)));
    await page.evaluate((w) => {
      const h = document.documentElement.scrollHeight;
      scrollTo({ top: w === 'top' ? 0 : w === 'middle' ? Math.round(h / 2) : h, behavior: 'instant' });
    }, where);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 900)));

    await page.locator('.w2-menu-btn').click();
    const menu = page.locator('.w2-menu');
    await expect(menu).toBeVisible();
    await page.waitForTimeout(500);

    const r = await page.evaluate(() => {
      const m = document.querySelector('.w2-menu')!.getBoundingClientRect();
      const n = document.querySelector('.w2-header')!.getBoundingClientRect();
      return { menuTop: m.top, menuBottom: m.bottom, navTop: n.top, vh: innerHeight };
    });
    expect(Math.abs(r.navTop), 'the header stays pinned at the viewport top').toBeLessThanOrEqual(1);
    expect(r.menuTop, 'the menu starts inside the viewport').toBeGreaterThanOrEqual(0);
    expect(r.menuTop).toBeLessThan(r.vh / 2);
    expect(r.menuBottom).toBeGreaterThan(r.menuTop + 100);
    await expect(menu.getByRole('link', { name: 'المنصّة' })).toBeInViewport();

    const y = await page.evaluate(() => scrollY);
    await page.locator('.w2-menu-btn').click();
    await expect(menu).toHaveCount(0, { timeout: 2000 });
    await page.waitForTimeout(300);
    const y2 = await page.evaluate(() => scrollY);
    expect(Math.abs(y2 - y), 'closing the menu leaves the page where it was').toBeLessThanOrEqual(2);
  });
}

test('menu drops in with an animation, not a pop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.waitForSelector('.w2-menu-btn');
  await page.locator('.w2-menu-btn').click();
  const first = await page.evaluate(() => {
    const m = document.querySelector('.w2-menu') as HTMLElement;
    const cs = getComputedStyle(m);
    return { name: cs.animationName, opacity: Number(cs.opacity), role: m.getAttribute('role') };
  });
  /* the open state is proven by the dialog itself (the world sheet is
     mounted only while open, role=dialog + aria-modal) */
  expect(first.role).toBe('dialog');
  expect(first.name).toContain('w2-fade');
  expect(first.opacity, 'the first frame is not already fully opaque').toBeLessThan(1);
});
