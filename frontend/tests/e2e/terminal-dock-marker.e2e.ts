import { test, expect } from './fixtures/e2e';
import type { Locator, Page } from '@playwright/test';

async function expectNoQuickNav(page: Page) {
  await expect(page.getByRole('navigation', { name: 'التنقّل السريع', exact: true, includeHidden: true })).toHaveCount(0);
  await expect(page.locator('.bottom-nav, .r404-dock-pill')).toHaveCount(0);
}

async function expectSeated(sidebar: Locator, name: string) {
  const item = sidebar.getByRole('link', { name, exact: true });
  await expect(item).toHaveAttribute('aria-current', 'page');
  await expect(sidebar.locator('[aria-current="page"]')).toHaveCount(1);
  const indicator = sidebar.locator('.sb-pill');
  await expect(indicator).toHaveAttribute('data-state', 'ready');
  await expect(indicator).toHaveCSS('opacity', '1');
  // Sidebar paint lies under the entire RTL row, unlike the old dock's inset.
  // Compare all edges once the drawer and marker are actually on screen.
  await expect.poll(() => item.evaluate(el => {
    const row = el.getBoundingClientRect();
    const marker = el.closest('.sidebar-nav')!.querySelector('.sb-pill')!.getBoundingClientRect();
    if (!row.width || !row.height || row.left < 0 || row.right > innerWidth) return Infinity;
    return Math.max(
      Math.abs(marker.left - row.left), Math.abs(marker.right - row.right),
      Math.abs(marker.top - row.top), Math.abs(marker.bottom - row.bottom),
    );
  })).toBeLessThanOrEqual(1);
}

for (const [theme, reducedMotion] of [['light', 'no-preference'], ['dark', 'reduce']] as const) {
  test.describe(`Student sidebar marker (${theme}, ${reducedMotion})`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: theme, viewport: { width: 390, height: 844 }, reducedMotion });

    test('the active seat survives resize, the drawer round trip and real navigation', async ({ page }) => {
      const overview = 'لوحة التحكم';
      const courses = 'مقرّراتي الدراسية';
      await page.goto('/student/dashboard');
      await expect(page.locator('h1.pf-page-title')).toBeVisible();
      const launcher = page.locator('.topbar-mobile-toggle');
      const drawer = page.getByRole('navigation', { name: 'القائمة الرئيسية', exact: true });
      await expect(drawer).toHaveCount(0);
      await expectNoQuickNav(page);
      await launcher.click();
      await expectSeated(drawer, overview);
      await expectNoQuickNav(page);

      await page.setViewportSize({ width: 768, height: 1024 });
      await expectSeated(drawer, overview);
      await expectNoQuickNav(page);
      await page.setViewportSize({ width: 430, height: 932 });
      await expectSeated(drawer, overview);
      await expectNoQuickNav(page);

      // Browser Back traverses the real drawer history entry, not a fake Escape.
      await page.goBack();
      await expect(drawer).toHaveCount(0);
      await expect(page).toHaveURL(/\/student\/dashboard$/);
      await expect(launcher).toBeFocused();
      await launcher.click();
      await expectSeated(drawer, overview);
      await page.keyboard.press('Escape');
      await expect(drawer).toHaveCount(0);
      await expect(launcher).toBeFocused();
      await expectNoQuickNav(page);

      // Observe the real route change, not the retired dock's data-motion flag.
      await launcher.click();
      await expectSeated(drawer, overview);
      await drawer.locator('.sb-pill').evaluate(el => {
        (el as HTMLElement & { __routeTransforms?: string[] }).__routeTransforms = [];
        el.addEventListener('transitionrun', event => {
          if (event.target === el && (event as TransitionEvent).propertyName === 'transform') {
            (el as HTMLElement & { __routeTransforms?: string[] }).__routeTransforms!.push(location.pathname);
          }
        });
      });
      await drawer.getByRole('link', { name: courses, exact: true }).click();
      await expect(page).toHaveURL(/\/student\/courses$/);
      await expect(drawer).toHaveCount(0);
      await expectNoQuickNav(page);
      await launcher.click();
      await expectSeated(drawer, courses);
      await expectNoQuickNav(page);
      const indicator = drawer.locator('.sb-pill');
      const transforms = () => indicator.evaluate(el => (el as HTMLElement & { __routeTransforms?: string[] }).__routeTransforms);
      const time = await indicator.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration));
      if (reducedMotion === 'reduce') {
        await expect(indicator).toHaveCSS('transition-property', 'none');
        expect(time).toBeLessThanOrEqual(.00001);
        expect(await transforms()).toEqual([]);
      } else {
        await expect(indicator).toHaveCSS('transition-property', 'transform');
        expect(time).toBeGreaterThan(.01);
        await expect.poll(transforms).toContain('/student/courses');
      }

      await page.setViewportSize({ width: 1024, height: 768 });
      await page.reload();
      await expect(launcher).toBeHidden();
      await expect(drawer).toBeVisible();
      await expectSeated(drawer, courses);
      await expectNoQuickNav(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(drawer).toHaveCount(0);
      await expectNoQuickNav(page);
      await launcher.click();
      await expectSeated(drawer, courses);
      await expectNoQuickNav(page);
    });
  });
}
