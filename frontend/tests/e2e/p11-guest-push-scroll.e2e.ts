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

type WheelEngine = {
  targetScroll: number;
  isScrolling: false | 'native' | 'smooth';
  raf: (time: number) => void;
  reset: () => void;
  scrollTo: (target: number, options?: { immediate?: boolean }) => void;
};
type WheelProbe = Window & {
  __ulaLenis?: WheelEngine;
  glideSeat?: { y: number; target: number; mode: WheelEngine['isScrolling'] };
  glideFrames?: Array<{ y: number; mode: WheelEngine['isScrolling'] }>;
};

test('keyboard PUSH cancels an in-flight wheel glide before it can restore the old offset', async ({ page }) => {
  const home = page.locator('#tl-hero-title');
  const heading = page.locator('#main.p369-main').getByRole('heading', { name: 'كلياتك تُبنى على أُلارا', level: 1 });
  const footerLink = page.locator('footer a[href="/colleges"]').filter({ visible: true }).first();
  await page.goto('/');
  await expect(home).toBeVisible();
  await footerLink.click();
  await expect(heading).toBeVisible();
  await page.goBack();
  await expect(home).toBeVisible();
  await footerLink.focus();
  await expect(footerLink).toBeFocused();
  await expect.poll(() => page.evaluate(() => (window as WheelProbe).__ulaLenis?.targetScroll ?? 0)).toBeGreaterThan(1000);
  await page.evaluate(() => {
    const probe = window as WheelProbe;
    const engine = probe.__ulaLenis;
    if (!engine) throw new Error('This scenario requires the live guest scroll engine');
    const { raf, reset, scrollTo } = engine;
    let initialTime: number | undefined;
    // Hold the interleaving by slowing the genuine engine clock. The real
    // wheel is still responsible for starting the glide and choosing its target.
    engine.raf = function (now) {
      initialTime ??= now;
      raf.call(this, initialTime + (now - initialTime) / 1000);
    };
    const capturePush = () => {
      if (location.pathname !== '/colleges' || probe.glideSeat) return;
      probe.glideSeat = { y: window.scrollY, target: engine.targetScroll, mode: engine.isScrolling };
      const frames: NonNullable<WheelProbe['glideFrames']> = [];
      probe.glideFrames = frames;
      const sample = () => {
        frames.push({ y: window.scrollY, mode: engine.isScrolling });
        if (frames.length < 10) requestAnimationFrame(sample);
        else engine.raf = raf;
      };
      requestAnimationFrame(sample);
    };
    engine.reset = function () {
      capturePush();
      reset.call(this);
    };
    engine.scrollTo = function (target, options) {
      if (target === 0 && options?.immediate) capturePush();
      scrollTo.call(this, target, options);
    };
  });
  await page.mouse.move(640, 500);
  await page.mouse.wheel(0, -100_000);
  await expect.poll(() => page.evaluate(() => {
    const engine = (window as WheelProbe).__ulaLenis;
    return { target: engine?.targetScroll, mode: engine?.isScrolling };
  })).toEqual({ target: 0, mode: 'smooth' });
  await expect(footerLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heading).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as WheelProbe).glideFrames?.length ?? 0)).toBe(10);
  const { seat, frames } = await page.evaluate(() => {
    const { glideSeat, glideFrames } = window as WheelProbe;
    return { seat: glideSeat, frames: glideFrames ?? [] };
  });
  expect(seat?.y).toBeGreaterThan(0);
  expect(seat).toMatchObject({ target: 0, mode: 'smooth' });
  expect(frames.map(({ y }) => y)).toEqual(Array<number>(10).fill(0));
  expect(frames.some(({ mode }) => mode === 'smooth')).toBe(false);
});
