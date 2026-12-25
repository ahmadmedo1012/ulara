import { test, expect } from './fixtures/e2e';

const profiles = [
  [390, 844, 'light', 'keyboard'],
  [390, 844, 'dark', 'pointer'],
  [1280, 800, 'light', 'pointer'],
  [1280, 800, 'dark', 'keyboard'],
] as const;

for (const [width, height, themeSeed, input] of profiles) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test.describe(`${width} ${themeSeed} ${input} ${reducedMotion}`, () => {
      test.use({ e2eRole: 'guest', viewport: { width, height }, themeSeed, colorScheme: themeSeed, reducedMotion });

      test('guest reveal starts without an invisible cover or a synthetic delay', async ({ page }, testInfo) => {
        const home = page.locator('#tl-hero-title');
        const main = page.locator('#main.p369-main');
        const heading = main.getByRole('heading', { name: 'كلياتك تُبنى على أُلارا', level: 1 });
        const link = page.locator('a[href="/colleges"]').filter({ visible: true }).first();
        const skip = page.getByRole('link', { name: 'تخطَّ إلى المحتوى' }).first();

        // A direct cold load has no predecessor transition to clean up.
        await page.goto('/colleges');
        await expect(heading).toBeVisible();
        await page.goto('/');
        await expect(home).toBeVisible();
        await link.click();
        await expect(heading).toBeVisible();
        await page.goBack();
        await expect(home).toBeVisible();

        const capture = await page.evaluateHandle(() => {
          const frames: Array<{ delay: string; sweep: boolean; coverAnimations: number }> = [];
          const inspect = () => {
            if (location.pathname !== '/colleges') return;
            const inner = document.querySelector('#main.p369-main .guest-reveal-inner');
            if (!inner) return;
            const covers = [...document.querySelectorAll('.sx')];
            frames.push({
              delay: getComputedStyle(inner).animationDelay,
              sweep: inner.getAnimations().some((a) => a instanceof CSSAnimation && a.animationName === 'guest-reveal-sweep'),
              coverAnimations: covers.reduce((count, cover) => count + cover.getAnimations({ subtree: true }).length, 0),
            });
          };
          const observer = new MutationObserver(inspect);
          observer.observe(document.body, { childList: true, subtree: true });
          return { read: () => frames, stop: () => observer.disconnect() };
        });

        if (input === 'keyboard') {
          await link.focus();
          await expect(link).toBeFocused();
          await page.keyboard.press('Enter');
        } else {
          await link.click();
        }
        await expect(heading).toBeVisible();
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

        const paint = (first: boolean) => heading.evaluate((element, first) => {
          const inner = element.closest('.guest-reveal-inner');
          const sweep = inner?.getAnimations().find((a) => a instanceof CSSAnimation && a.animationName === 'guest-reveal-sweep');
          if (sweep && first) {
            sweep.pause();
            sweep.currentTime = 0;
          } else {
            sweep?.finish();
          }
          const rect = element.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return { headingHit: !!hit && element.contains(hit), focus: document.activeElement?.tagName };
        }, first);
        const first = await paint(true);
        const firstPng = await page.screenshot({ animations: 'allow', scale: 'css' });
        const last = await paint(false);
        const lastPng = await page.screenshot({ animations: 'allow', scale: 'css' });
        await testInfo.attach('first-readable-frame', { body: firstPng, contentType: 'image/png' });
        await testInfo.attach('settled', { body: lastPng, contentType: 'image/png' });
        expect(first.headingHit).toBe(true);
        expect(last).toEqual(first);

        const frames = await capture.evaluate((ledger) => { ledger.stop(); return ledger.read(); });
        await capture.dispose();
        await testInfo.attach('route-animation-registry', { body: JSON.stringify(frames), contentType: 'application/json' });
        expect(frames.length).toBeGreaterThan(0);
        expect([...new Set(frames.map((frame) => frame.delay))], 'incoming reveal delays').toEqual(['0s']);
        expect(Math.max(...frames.map((frame) => frame.coverAnimations)), 'cover animation registry').toBe(0);
        expect(frames.some((frame) => frame.sweep)).toBe(reducedMotion === 'no-preference');

        await page.keyboard.press('Tab');
        await expect(skip).toBeFocused();
        await page.goBack();
        await expect(home).toBeVisible();
        await page.goForward();
        await expect(heading).toBeVisible();
      });
    });
  }
}
