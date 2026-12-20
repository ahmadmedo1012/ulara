/**
 * mobile-menu.e2e.ts — the phone menu opens in view wherever the page is
 * scrolled. Regression: the scroll lock put overflow:hidden on html AND
 * body, which made the sticky header stick to a non-scrolling body, so
 * opening the menu mid-page or at the end left it far off-screen until the
 * visitor scrolled back to the top. Also pins the smooth drop (it animates
 * in, it does not pop) and that it closes cleanly.
 *
 * r453 measures the fixed island, native dialog, scroll lock and animated
 * arrival using the controls a visitor actually uses.
 */
import { test, expect } from './fixtures/qa';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

for (const where of ['top', 'middle', 'bottom'] as const) {
  test(`menu opens in view when scrolled to the ${where}`, async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'فتح القائمة' });
    await expect(trigger).toBeVisible();
    const topAtRest = await page.getByRole('banner').evaluate((e) => e.getBoundingClientRect().top);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 600)));
    await page.evaluate((w) => {
      const h = document.documentElement.scrollHeight;
      scrollTo({ top: w === 'top' ? 0 : w === 'middle' ? Math.round(h / 2) : h, behavior: 'instant' });
    }, where);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 900)));

    await trigger.click();
    const menu = page.getByRole('dialog', { name: 'أُلارا' });
    await expect(menu).toBeVisible();
    await page.waitForTimeout(500);

    const r = await page.evaluate(() => {
      const m = document.querySelector('#tl-mobile-menu')!.getBoundingClientRect();
      const n = document.querySelector('header.tl-header')!.getBoundingClientRect();
      return { menuTop: m.top, menuBottom: m.bottom, navTop: n.top, vh: innerHeight };
    });
    expect(Math.abs(r.navTop - topAtRest), 'the header keeps its fixed inset').toBeLessThanOrEqual(1);
    expect(r.menuTop, 'the menu starts inside the viewport').toBeGreaterThanOrEqual(0);
    expect(r.menuTop).toBeLessThan(r.vh / 2);
    expect(r.menuBottom).toBeGreaterThan(r.menuTop + 100);
    await expect(menu.locator('summary').filter({ hasText: 'المنصّة' })).toBeInViewport();

    const y = await page.evaluate(() => scrollY);
    await menu.getByRole('button', { name: 'إغلاق القائمة' }).click();
    await expect(menu).toBeHidden({ timeout: 2000 });
    await page.waitForTimeout(300);
    const y2 = await page.evaluate(() => scrollY);
    expect(Math.abs(y2 - y), 'closing the menu leaves the page where it was').toBeLessThanOrEqual(2);
  });
}

test('menu drops in with an animation, not a pop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'فتح القائمة' });
  await trigger.evaluate((node) => {
    node.addEventListener('click', () => {
      requestAnimationFrame(() => {
        const dialog = document.querySelector<HTMLDialogElement>('#tl-mobile-menu')!;
        const css = getComputedStyle(dialog);
        dialog.dataset.testEntry = `${css.animationName}:${css.opacity}`;
      });
    }, { once: true });
  });
  await trigger.click();
  const menu = page.getByRole('dialog', { name: 'أُلارا' });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('data-test-entry', /^tl-menu-arrive:/);
  const entry = await menu.getAttribute('data-test-entry');
  expect(Number(entry?.split(':')[1]), 'the first frame is not fully opaque').toBeLessThan(1);
});
