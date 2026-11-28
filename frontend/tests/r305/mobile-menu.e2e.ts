/**
 * mobile-menu.e2e.ts — the phone menu opens in view wherever the page is
 * scrolled. Regression: the scroll lock put overflow:hidden on html AND
 * body, which made the sticky header stick to a non-scrolling body, so
 * opening the menu mid-page or at the end left it far off-screen until the
 * visitor scrolled back to the top. Also pins the smooth drop (it animates
 * in, it does not pop) and that it closes cleanly.
 */
import { test, expect } from './fixtures/qa';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

for (const where of ['top', 'middle', 'bottom'] as const) {
  test(`menu opens in view when scrolled to the ${where}`, async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.w369-nav-burger');
    await page.evaluate(() => new Promise((r) => setTimeout(r, 600)));
    await page.evaluate((w) => {
      const h = document.documentElement.scrollHeight;
      scrollTo({ top: w === 'top' ? 0 : w === 'middle' ? Math.round(h / 2) : h, behavior: 'instant' });
    }, where);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 900)));

    await page.locator('.w369-nav-burger').click();
    const menu = page.locator('.w369-mobile-menu');
    await expect(menu).toBeVisible();
    await page.waitForTimeout(500);

    const r = await page.evaluate(() => {
      const m = document.querySelector('.w369-mobile-menu')!.getBoundingClientRect();
      const n = document.querySelector('.w369-nav')!.getBoundingClientRect();
      return { menuTop: m.top, menuBottom: m.bottom, navTop: n.top, vh: innerHeight };
    });
    expect(Math.abs(r.navTop), 'the header stays pinned at the viewport top').toBeLessThanOrEqual(1);
    expect(r.menuTop, 'the menu starts inside the viewport').toBeGreaterThanOrEqual(0);
    expect(r.menuTop).toBeLessThan(r.vh / 2);
    expect(r.menuBottom).toBeGreaterThan(r.menuTop + 100);
    await expect(menu.getByRole('link', { name: 'أنشئ حسابك' })).toBeInViewport();

    const y = await page.evaluate(() => scrollY);
    await page.locator('.w369-nav-burger').click();
    await expect(menu).toHaveCount(0, { timeout: 2000 });
    await page.waitForTimeout(300);
    const y2 = await page.evaluate(() => scrollY);
    expect(Math.abs(y2 - y), 'closing the menu leaves the page where it was').toBeLessThanOrEqual(2);
  });
}

test('menu drops in with an animation, not a pop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.waitForSelector('.w369-nav-burger');
  await page.locator('.w369-nav-burger').click();
  const first = await page.evaluate(() => {
    const m = document.querySelector('.w369-mobile-menu') as HTMLElement;
    const cs = getComputedStyle(m);
    return { name: cs.animationName, opacity: Number(cs.opacity), state: m.dataset.state };
  });
  expect(first.state).toBe('open');
  expect(first.name).toContain('w369-menu-in');
  expect(first.opacity, 'the first frame is not already fully opaque').toBeLessThan(1);
});
