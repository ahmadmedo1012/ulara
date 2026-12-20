import { test, expect } from './fixtures/e2e';
import type { Locator } from '@playwright/test';

async function expectSeated(dock: Locator, name: string) {
  const item = dock.getByRole('link', { name, exact: true });
  await expect(item).toHaveAttribute('aria-current', 'page');
  await expect(dock.locator('[aria-current="page"]')).toHaveCount(1);
  const indicator = dock.locator('.r404-dock-pill');
  await expect(indicator).toHaveAttribute('data-state', 'ready');
  await expect(indicator).toHaveCSS('opacity', '1');
  // The decorative surface must really sit under the RTL link. Merely
  // checking its CSS color misses a marker rendered outside the viewport.
  await expect.poll(() => item.evaluate(el => {
    const cell = el.getBoundingClientRect();
    const marker = el.parentElement!.querySelector('.r404-dock-pill')!.getBoundingClientRect();
    return Math.max(Math.abs(marker.left - cell.left - 7), Math.abs(cell.right - marker.right - 7));
  })).toBeLessThanOrEqual(1);
}

for (const [theme, reducedMotion] of [['light', 'no-preference'], ['dark', 'reduce']] as const) {
  test.describe(`Terminal dock marker (${theme}, ${reducedMotion})`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: theme, viewport: { width: 390, height: 844 }, reducedMotion });

    test('the active seat survives resize, the drawer round trip and real navigation', async ({ page }) => {
      await page.goto('/student/dashboard');
      await expect(page.locator('h1.pf-page-title')).toBeVisible();
      const dock = page.getByRole('navigation', { name: 'التنقّل السريع' });
      const indicator = dock.locator('.r404-dock-pill');
      await expectSeated(dock, 'الرئيسية');
      await expect(indicator).toHaveAttribute('data-motion', 'none');

      await page.setViewportSize({ width: 768, height: 1024 });
      await expectSeated(dock, 'الرئيسية');
      await expect(indicator).toHaveAttribute('data-motion', 'none');
      await page.setViewportSize({ width: 430, height: 932 });
      const drawer = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
      await dock.getByRole('button', { name: 'المزيد: فتح القائمة الكاملة' }).click();
      await expect(drawer).toBeVisible();
      await expect(dock).toBeHidden();
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expectSeated(dock, 'الرئيسية');
      await expect(indicator).toHaveAttribute('data-motion', 'none');

      await page.setViewportSize({ width: 1024, height: 768 });
      await expect(dock).toBeHidden();
      await page.reload();
      await expect(drawer).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      await expectSeated(dock, 'الرئيسية');
      await expect(indicator).toHaveAttribute('data-motion', 'none');

      await dock.getByRole('link', { name: 'مقرراتي', exact: true }).click();
      await expect(page).toHaveURL(/\/student\/courses$/);
      await expectSeated(dock, 'مقرراتي');
      await expect(indicator).toHaveAttribute('data-motion', 'route');
      const time = await indicator.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration));
      if (reducedMotion === 'reduce') expect(time).toBeLessThanOrEqual(.00001);
      else expect(time).toBeGreaterThan(.01);
    });
  });
}
