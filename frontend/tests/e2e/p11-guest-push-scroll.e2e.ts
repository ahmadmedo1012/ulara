import { test, expect } from './fixtures/e2e';

type ScrollProbe = {
  __ulaLenis?: { targetScroll: number; scrollTo: (...args: unknown[]) => unknown };
  holdScrollNotification?: boolean;
  resetSeat?: { y: number; target: number };
};

test.use({ e2eRole: 'guest', viewport: { width: 1280, height: 800 }, themeSeed: 'dark', colorScheme: 'dark', reducedMotion: 'no-preference' });

test('keyboard PUSH reconciles the actual scroll when the native notification is late', async ({ page }) => {
  await page.addInitScript(() => {
    // Control delivery order only. Focus, scroll position, Enter, routing,
    // and the native scroll call itself all remain real browser behavior.
    window.addEventListener('scroll', (event) => {
      if ((window as Window & ScrollProbe).holdScrollNotification) event.stopImmediatePropagation();
    }, { capture: true });
  });
  const home = page.locator('#tl-hero-title');
  const heading = page.locator('#main.p369-main').getByRole('heading', { name: 'كلياتك تُبنى على أُلارا', level: 1 });
  const footerLink = page.locator('footer a[href="/colleges"]').filter({ visible: true }).first();
  await page.goto('/');
  await expect(home).toBeVisible();
  await footerLink.click();
  await expect(heading).toBeVisible();
  await page.goBack();
  await expect(home).toBeVisible();
  await page.keyboard.press('Home');
  await expect.poll(() => page.evaluate(() => ({ y: scrollY, target: (window as Window & ScrollProbe).__ulaLenis?.targetScroll }))).toEqual({ y: 0, target: 0 });
  await page.evaluate(() => {
    const probe = window as Window & ScrollProbe;
    const lenis = probe.__ulaLenis;
    if (!lenis) throw new Error('This scenario requires the live guest scroll engine');
    const original = lenis.scrollTo;
    probe.holdScrollNotification = true;
    lenis.scrollTo = function (...args) {
      if (location.pathname === '/colleges' && args[0] === 0 && probe.holdScrollNotification) {
        probe.resetSeat = { y: window.scrollY, target: lenis.targetScroll };
        probe.holdScrollNotification = false;
        lenis.scrollTo = original;
      }
      return Reflect.apply(original, this, args);
    };
  });
  await footerLink.focus();
  await expect(footerLink).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await page.keyboard.press('Enter');
  await expect(heading).toBeVisible();
  const seat = await page.evaluate(() => (window as Window & ScrollProbe).resetSeat);
  expect(seat?.y).toBeGreaterThan(0);
  expect(seat?.target).toBe(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'تخطَّ إلى المحتوى' }).first()).toBeFocused();
  await page.goBack();
  await expect(home).toBeVisible();
  await page.goForward();
  await expect(heading).toBeVisible();
});
