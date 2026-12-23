import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

async function exposed(control: Locator) {
  return control.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const root = el.closest('.sidebar-nav') ?? el.closest('.sidebar');
    const clip = root?.getBoundingClientRect();
    if (!clip || rect.height < 44 || rect.width < 44) return false;
    return rect.top >= Math.max(0, clip.top) - 1
      && rect.bottom <= Math.min(innerHeight, clip.bottom) + 1
      && rect.left >= 0 && rect.right <= innerWidth
      && el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
  });
}

const roles = [
  { role: 'TEACHER', dashboard: '/teacher/dashboard' },
  { role: 'ADMIN', dashboard: '/admin/dashboard' },
  { role: 'QUALITY', dashboard: '/quality/dashboard' },
  { role: 'OWNER', dashboard: '/owner/dashboard' },
] as const;

for (const scope of roles) {
  for (const theme of ['light', 'dark'] as const) {
    test.describe(`${scope.role} compact role drawer (${theme})`, () => {
      test.use({ e2eRole: scope.role, themeSeed: theme,
        reducedMotion: theme === 'light' ? 'reduce' : 'no-preference' });

      test('keeps two initial destinations and utilities within reach', async ({ page }, info) => {
        // Two landscape shapes. Both heights leave room for a 44px close,
        // two 44px destinations, and the rail's pinned theme and tour.
        for (const [width, height] of [[740, 320], [568, 320]] as const) {
          await page.setViewportSize({ width, height });
          await page.goto(scope.dashboard);
          const trigger = page.locator('.topbar-mobile-toggle');
          const rail = page.locator('#app-primary-navigation');
          const nav = rail.locator('.sidebar-nav');
          const close = rail.getByRole('button', { name: 'إغلاق القائمة' });
          const links = nav.getByRole('link');
          const current = nav.locator('[aria-current="page"]');
          const sections = rail.getByRole('button', { name: 'كل الأقسام' });
          const search = rail.getByRole('button', { name: 'البحث والأوامر' });
          const checked = rail.getByRole('radio', { checked: true });
          const tour = rail.getByRole('button', { name: 'إعادة عرض الجولة' });

          await trigger.press('Enter');
          await expect(close).toBeFocused();
          await expect(current).toHaveAttribute('href', scope.dashboard);
          for (const target of [links.nth(0), links.nth(1), current, close, sections, search, checked, tour]) {
            await expect.poll(() => exposed(target)).toBe(true);
          }

          if (process.env.ULARA_DRAWER_CAPTURES) {
            const frame = `${process.env.ULARA_DRAWER_CAPTURES}/${scope.role.toLowerCase()}-${theme}-${width}.png`;
            await page.screenshot({ path: frame, animations: 'disabled' });
            await info.attach('compact drawer with keyboard focus', { path: frame, contentType: 'image/png' });
          }

          // Both ends of the focus trap, and Escape returns to the launcher.
          await page.keyboard.press('Shift+Tab');
          await expect(tour).toBeFocused();
          await page.keyboard.press('Tab');
          await expect(close).toBeFocused();
          await nav.evaluate((el) => { el.scrollTop = el.scrollHeight; });
          expect(await nav.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
          for (const target of [close, sections, search, checked, tour]) {
            await expect.poll(() => exposed(target)).toBe(true);
          }
          await page.keyboard.press('Escape');
          await expect(trigger).toBeFocused();
          await expect(rail).toHaveJSProperty('inert', true);

          // A pointer at the actual center must activate a visible, different
          // route without Playwright scrolling the drawer on our behalf.
          await trigger.click();
          await nav.evaluate((el) => { el.scrollTop = 0; });
          const other = await links.nth(0).getAttribute('href') === scope.dashboard ? links.nth(1) : links.nth(0);
          await expect.poll(() => exposed(other)).toBe(true);
          const href = await other.getAttribute('href');
          const target = await other.boundingBox();
          if (!href || !target) throw new Error('The initial alternate destination is missing');
          await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
          await expect.poll(() => new URL(page.url()).pathname).toBe(href);
          await expect(rail).toHaveJSProperty('inert', true);
          await page.goBack();
          await expect.poll(() => new URL(page.url()).pathname).toBe(scope.dashboard);
          await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        }
      });
    });
  }
}
