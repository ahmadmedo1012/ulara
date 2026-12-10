/**
 * r397-error-plates.e2e.ts — the error sheets' illustrated scene (r405 re-pin).
 * r405 re-pin: the world/2 rebuild (568b8315) replaced the r397 ink
 * engravings with the flat world scenes (.gfx-arch-plate > Illustration);
 * this spec had pinned a DOM that no longer renders. Same contract,
 * current art family: each sheet renders its ONE scene svg, the title
 * rides the app H1 rung (CTAs inside the fold), CLS ≤ 0.05.
 */
import { test, expect } from './fixtures/e2e';

const SHEETS = [
  { route: '/404', h1: 'هذه الصفحة تغيّبت عن الحضور', seal: true },
  { route: '/403', h1: 'هذه الصفحة خارج نطاق صلاحياتك', seal: true },
  { route: '/500', h1: /خللٌ من جانبنا/, seal: true },
  { route: '/maintenance', h1: 'أُلارا في صيانة قصيرة', seal: true },
] as const;

for (const sheet of SHEETS) {
  test(`${sheet.route} renders its scene inside the fold`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(sheet.route);
    await expect(page.locator('h1')).toContainText(sheet.h1 as never);
    const scene = page.locator('.gfx-arch-plate svg');
    await expect(scene.first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    // Primary way home is inside the first screen.
    const cta = page.locator(".nf-actions a, .p369-t5 a");
    await expect(cta.first()).toBeVisible();
    const ctaBox = await cta.first().boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(ctaBox!.y).toBeLessThan(900);
    const h1Size = await page.locator('h1').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(h1Size).toBeLessThanOrEqual(48);
  });

  test(`${sheet.route} CLS stays ≤ 0.05`, async ({ page }) => {
    await page.goto(sheet.route);
    const cls = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let value = 0;
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const shift = entry as { hadRecentInput?: boolean; value?: number };
              if (!shift.hadRecentInput) value += shift.value ?? 0;
            }
          });
          observer.observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => {
            observer.disconnect();
            resolve(value);
          }, 2500);
        }),
    );
    expect(cls).toBeLessThanOrEqual(0.05);
  });
}
