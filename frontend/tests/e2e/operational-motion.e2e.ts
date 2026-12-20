import { test, expect } from './fixtures/e2e';

const routeLeg = 'r404-route-in';
type RouteSample = { legs: string[]; bad: number; frames: number };
type ProbeWindow = Window & { __routeMotionProbe?: RouteSample };

for (const [width, theme] of [[320, 'light'], [390, 'dark']] as const) {
  test.describe(`RTL ${width}px ${theme}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: theme, viewport: { width, height: 844 } });

    test('keyboard navigation runs one route entry and does not move the scrollport sideways', async ({ page }) => {
      await page.goto('/student/dashboard');
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const toggle = page.locator('.topbar-mobile-toggle');
      await toggle.focus();
      await page.keyboard.press('Enter');
      const drawer = page.locator('nav.sidebar');
      await expect(drawer).toBeVisible();
      // The drawer's Escape path returns to the keyboard trigger.
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(toggle).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(drawer).toBeVisible();
      const destination = drawer.locator('a[href="/student/schedule"]').first();
      await destination.focus();
      await page.evaluate((routeName) => {
        const before = document.querySelector('.page-transition-inner');
        const result: RouteSample = { legs: [], bad: 0, frames: 0 };
        const seen = new Set<Animation>();
        let firstFrame = 0;
        const begun = performance.now();
        const sample = (now: number) => {
          const after = document.querySelector('.page-transition-inner');
          if (after && after !== before && location.pathname === '/student/schedule') {
            if (!firstFrame) firstFrame = now;
            const port = document.querySelector('.content');
            if (port) {
              result.frames++;
              if (port.scrollWidth > port.clientWidth + 1 || port.scrollLeft !== 0 || window.scrollX !== 0) result.bad++;
            }
            for (const animation of document.getAnimations()) {
              if (!(animation instanceof CSSAnimation) || seen.has(animation)) continue;
              if ([routeName, 'w-route-enter', 'page-enter'].includes(animation.animationName)) {
                seen.add(animation);
                result.legs.push(animation.animationName);
              }
            }
          }
          if ((firstFrame && now - firstFrame > 650) || now - begun > 14_000) {
            (window as ProbeWindow).__routeMotionProbe = result;
          } else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }, routeLeg);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/student\/schedule$/);
      await expect(page.locator('main h1')).toBeVisible();
      const readProbe = () => page.evaluate(() => (window as ProbeWindow).__routeMotionProbe);
      await expect.poll(readProbe).toBeDefined();
      const result = (await readProbe())!;
      expect(result.legs).toEqual([routeLeg]);
      expect(result.frames).toBeGreaterThan(1);
      expect(result.bad).toBe(0);
      await expect(drawer).toBeHidden();
      if (process.env.MOTION_SHOTS) await page.screenshot({ path: `${process.env.MOTION_SHOTS}/motion-rtl-${width}-${theme}.png` });
    });

    test('nested skeleton placeholders share one pulse and immediately stop under reduced motion', async ({ page }) => {
      await page.goto('/student/dashboard');
      await expect(page.locator('main h1')).toBeVisible();
      await page.evaluate(() => {
        const group = document.createElement('div');
        group.id = 'loading-pulse-probe';
        group.setAttribute('aria-busy', 'true');
        group.innerHTML = '<span class="skeleton" aria-hidden="true"></span><div aria-busy="true"><span class="pat-skeleton" aria-hidden="true"></span></div>';
        document.querySelector('.content-inner')!.append(group);
      });
      const group = page.locator('#loading-pulse-probe');
      await expect(group).toHaveCSS('animation-name', 'loading-region-pulse');
      await expect(group.locator('[aria-busy]')).toHaveCSS('animation-name', 'none');
      await expect(group.locator('.skeleton')).toHaveCSS('animation-name', 'none');
      await expect(group.locator('.pat-skeleton')).toHaveCSS('animation-name', 'none');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(group).toHaveCSS('animation-name', 'none');
      await expect(group).toHaveAttribute('aria-busy', 'true');
    });
  });
}

test.describe('guest live motion preferences', () => {
  test.use({ e2eRole: 'guest', viewport: { width: 1280, height: 800 } });

  test('Lenis tears down and resumes without a reload or native-scroll jump', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-lenis-on', '');
    const privacy = page.getByRole('link', { name: 'الخصوصية', exact: true }).last();
    await expect(privacy).toBeAttached();
    await page.evaluate(() => window.scrollTo({ top: 256, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(256);
    const y = await page.evaluate(() => window.scrollY);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(html).not.toHaveAttribute('data-lenis-on');
    expect(await page.evaluate(() => '__ulaLenis' in window)).toBe(false);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(html).toHaveAttribute('data-lenis-on', '');
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await expect(page).toHaveURL(/\/$/);
    await privacy.click();
    await expect(page).toHaveURL(/\/legal\/privacy$/);
    await expect(html).not.toHaveAttribute('data-lenis-on');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(html).not.toHaveAttribute('data-lenis-on');
    expect(await page.evaluate(() => '__ulaLenis' in window)).toBe(false);
  });
});

test.describe('public product strip', () => {
  test.use({ e2eRole: 'guest', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('keyboard switches the phone strip with an instant scroll under reduced motion', async ({ page }) => {
    await page.goto('/');
    const rail = page.getByRole('tablist', { name: 'شاشات المنصّة' });
    await expect(rail).toBeVisible();
    const tab = rail.getByRole('tab', { selected: true });
    await tab.focus();
    await page.evaluate(() => {
      const native = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (options) {
        if (this.matches('.w2-win-panel') && typeof options === 'object') {
          document.documentElement.dataset.probePanelScroll = options.behavior;
        }
        native.call(this, options);
      };
    });
    await page.keyboard.press('ArrowLeft');
    await expect(rail.getByRole('tab', { selected: true })).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('data-probe-panel-scroll', 'instant');
  });
});
