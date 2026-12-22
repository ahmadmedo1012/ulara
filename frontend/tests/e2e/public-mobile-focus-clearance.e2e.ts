import { expect, test } from './fixtures/e2e';

const insets = { top: 28, left: 42, right: 54, bottom: 31 };
const registerName = 'أنشئ حسابك';

// Keep the pixels independent of third-party fonts and scripts. The
// normal fixture transport still handles same-origin API requests.
test.beforeEach(async ({ context }) => {
  const origin = new URL(process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173').origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const theme of ['light', 'dark'] as const) {
  test.describe(`PublicNav short-scrollport clearance (${theme})`, () => {
    test.use({ themeSeed: theme, reducedMotion: 'reduce' });

    for (const insetMode of ['zero', 'asymmetric'] as const) {
      test(`natural Tab shows the full Register ring at 740×320 with ${insetMode} insets`, async ({ browserName, page, context }, info) => {
        test.skip(browserName !== 'chromium' && insetMode === 'asymmetric', 'Asymmetric insets require Chromium CDP');
        await page.setViewportSize({ width: 740, height: 320 });
        if (insetMode === 'asymmetric') {
          const client = await context.newCDPSession(page);
          await client.send('Emulation.setSafeAreaInsetsOverride', { insets });
        }
        await page.goto('/capabilities');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const burger = page.getByRole('banner').getByRole('button', { name: 'فتح القائمة' });
        const menu = page.locator('#p369-mobile-menu');
        const register = menu.getByRole('link', { name: registerName });
        const isFocused = (el: Element) => document.activeElement === el;
        for (let i = 0; i < 10 && !(await burger.evaluate(isFocused)); i += 1) await page.keyboard.press('Tab');
        await expect(burger).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(menu).toHaveAttribute('data-state', 'open');
        await page.keyboard.press('Tab');
        await expect(menu.getByRole('link', { name: 'الصفحة الرئيسية' })).toBeFocused();
        for (let i = 0; i < 18 && !(await register.evaluate(isFocused)); i += 1) await page.keyboard.press('Tab');
        await expect(register).toBeFocused();

        const clearance = await register.evaluate(async el => {
          await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
          const panel = el.closest('#p369-mobile-menu')!;
          const button = el.getBoundingClientRect();
          const border = panel.getBoundingClientRect();
          const clipTop = border.top + panel.clientTop;
          const clipLeft = border.left + panel.clientLeft;
          const ring = getComputedStyle(el);
          return {
            outline: parseFloat(ring.outlineWidth) + parseFloat(ring.outlineOffset),
            drawsOutline: ring.outlineStyle !== 'none' && el.matches(':focus-visible'),
            top: button.top - clipTop,
            bottom: clipTop + panel.clientHeight - button.bottom,
            left: button.left - clipLeft,
            right: clipLeft + panel.clientWidth - button.right,
            width: button.width,
            height: button.height,
            scroll: panel.scrollTop,
            scrollable: panel.scrollHeight > panel.clientHeight,
          };
        });
        await info.attach('natural-tab-clearance', { body: JSON.stringify(clearance), contentType: 'application/json' });
        await page.screenshot({ path: info.outputPath(`tab-register-${theme}-${insetMode}.png`), animations: 'disabled' });
        expect(clearance.drawsOutline).toBe(true);
        expect(clearance.outline).toBeGreaterThan(0);
        expect(clearance.scrollable).toBe(true);
        expect(clearance.scroll).toBeGreaterThan(0);
        expect(clearance.width).toBeGreaterThanOrEqual(44);
        expect(clearance.height).toBeGreaterThanOrEqual(44);
        expect(Math.min(clearance.top, clearance.bottom, clearance.left, clearance.right)).toBeGreaterThanOrEqual(clearance.outline);

        const signIn = menu.getByRole('link', { name: 'تسجيل الدخول' });
        await page.keyboard.press('Tab');
        await expect(signIn).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(register).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(burger).toBeFocused();
        await expect(menu.getByRole('link')).toHaveCount(0);
      });
    }
  });
}
