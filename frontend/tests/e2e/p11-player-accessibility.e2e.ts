import type { Locator, Page } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { LECTURE_ID } from './fixtures/api-fixtures';

async function tabTo(page: Page, locator: Locator) {
  for (let i = 0; i < 40; i++) {
    if (await locator.evaluate(el => document.activeElement === el)) return;
    await page.keyboard.press('Tab');
  }
  await expect(locator).toBeFocused();
}

async function checkRing(control: Locator, forced: boolean, inset: boolean) {
  await expect(control).toBeFocused();
  await expect.poll(() => control.evaluate((el, useSystem) => {
    const style = getComputedStyle(el);
    const probe = document.createElement('span');
    // Compare resolved ink, not browser-specific serialization of a system color.
    probe.style.outlineColor = useSystem ? 'Highlight' : 'var(--terminal-lime)';
    el.append(probe);
    const expected = getComputedStyle(probe).outlineColor;
    probe.remove();
    return { visible: el.matches(':focus-visible'), solid: style.outlineStyle === 'solid', ink: style.outlineColor === expected,
      thick: parseFloat(style.outlineWidth) >= 2, inset: parseFloat(style.outlineOffset) < 0 };
  }, forced)).toMatchObject({ visible: true, solid: true, ink: true, thick: true, ...(inset ? { inset: true } : {}) });
}

const root = `/student/lectures/${LECTURE_ID}`;
for (const forced of [false, true]) for (const theme of ['light', 'dark'] as const) {
  test.describe(`player ring ${theme} ${forced ? 'forced colors' : 'standard'}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: theme, colorScheme: theme, viewport: { width: 320, height: 740 },
      reducedMotion: 'reduce', forcedColors: forced ? 'active' : 'none' });

    test('full-bleed track, compact action, and scroll-clipped speed menu', async ({ page }) => {
      await page.goto(root);
      const player = page.locator('.vpc.lecture-video-wrap');
      const slider = player.getByRole('slider', { name: 'شريط تقدّم المحاضرة' });
      const speed = player.getByRole('button', { name: /سرعة التشغيل/ });
      const view = player.getByRole('button', { name: 'خيارات العرض' });
      await expect(player).toHaveAttribute('data-compact-view', 'true');
      await expect(slider).toBeVisible();
      expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(forced);
      await tabTo(page, slider);
      await checkRing(slider, forced, true);
      if (process.env.P11_PLAYER_CAPTURES) await player.screenshot({ path: `${process.env.P11_PLAYER_CAPTURES}/${theme}-${forced}-slider.png` });
      await tabTo(page, speed);
      await checkRing(speed, forced, true);
      await page.keyboard.press('Enter');
      const menu = player.getByRole('menu', { name: 'سرعة التشغيل' });
      await expect(menu).toBeVisible();
      await page.keyboard.press('End');
      const item = menu.getByRole('menuitemradio').last();
      await checkRing(item, forced, true);
      await expect.poll(() => item.evaluate(el => {
        const m = el.closest('.vpc-menu')!;
        const r = el.getBoundingClientRect(), outer = m.getBoundingClientRect();
        const top = outer.top + m.clientTop, bottom = top + m.clientHeight;
        return r.top >= top - 0.75 && r.bottom <= bottom + 0.75 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })).toBe(true);
      if (process.env.P11_PLAYER_CAPTURES) await player.screenshot({ path: `${process.env.P11_PLAYER_CAPTURES}/${theme}-${forced}-menu.png` });
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await checkRing(speed, forced, true);
      await tabTo(page, view);
      await checkRing(view, forced, true);
    });
  });
}

for (const forced of [false, true]) {
  test.describe(`player fullscreen ring ${forced ? 'forced colors' : 'standard'}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: 'light', colorScheme: 'light', viewport: { width: 740, height: 320 },
      reducedMotion: 'reduce', forcedColors: forced ? 'active' : 'none' });
    test('native fullscreen retains the complete inset focus ring', async ({ page }) => {
      await page.goto(root);
      const player = page.locator('.vpc.lecture-video-wrap');
      const fullscreen = player.getByRole('button', { name: 'ملء الشاشة', exact: true });
      const slider = player.getByRole('slider', { name: 'شريط تقدّم المحاضرة' });
      await expect(fullscreen).toBeVisible();
      await tabTo(page, fullscreen);
      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => document.fullscreenElement?.classList.contains('vpc'))).toBe(true);
      // Seek the slider through the native tab order even after the fullscreen resize.
      await tabTo(page, slider);
      await checkRing(slider, forced, true);
      if (process.env.P11_PLAYER_CAPTURES) await player.screenshot({ path: `${process.env.P11_PLAYER_CAPTURES}/fullscreen-${forced}.png` });
    });
  });
}
