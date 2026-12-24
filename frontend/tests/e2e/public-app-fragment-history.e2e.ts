import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

async function expectBelowHeader(target: Locator) {
  await expect.poll(() => target.evaluate(el => {
    const heading = el.getBoundingClientRect();
    const header = document.querySelector('header')!.getBoundingClientRect();
    return heading.top >= header.bottom && heading.top <= header.bottom + 170;
  }), { timeout: 3_000 }).toBe(true);
}

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  for (const fallback of [false, true]) {
    test(`app restores the visible heading on Back and Forward at ${width}px${fallback ? ' without Navigation API' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      if (fallback) await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
      await page.goto(width === 390 ? '/app#app-install' : '/app');
      const toc = page.locator('.r405-toc');
      const installLink = toc.locator('a[href="#app-install"]');
      const iosLink = toc.locator('a[href="#app-ios"]');
      const install = page.locator('#app-install');
      const ios = page.locator('#app-ios');
      if (width === 1440) {
        await installLink.press('Enter');
        await expect(install).toBeFocused();
      } else await expect(toc).toBeHidden();
      await expect(page).toHaveURL(/#app-install$/);
      await expectBelowHeader(install);

      // The desktop rail retains ordinary anchor clicks. Phones instead
      // exercise a second same-document shared URL, with no rail interaction.
      if (width === 1440) await iosLink.click();
      else await page.goto('/app#app-ios');
      await expect(page).toHaveURL(/#app-ios$/);
      await expectBelowHeader(ios);

      await page.goBack();
      await expect(page).toHaveURL(/#app-install$/);
      await expectBelowHeader(install);
      await expect(ios).not.toBeInViewport();
      if (width === 1440) {
        await expect(installLink).toHaveAttribute('aria-current', 'location');
        await expect(iosLink).not.toHaveAttribute('aria-current', 'location');
      }
      const captures = !fallback && process.env.ULARA_PUBLIC_WAVE9_CAPTURES;
      if (captures) await page.screenshot({ path: `${captures}/app-back-${width}.png` });

      await page.goForward();
      await expect(page).toHaveURL(/#app-ios$/);
      await expectBelowHeader(ios);
      await expect(install).not.toBeInViewport();
      if (width === 1440) await expect(iosLink).toHaveAttribute('aria-current', 'location');
      if (captures) await page.screenshot({ path: `${captures}/app-forward-${width}.png` });
    });
  }

  test(`invalid app fragments leave the public document at the top at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const hash of ['missing-public-section', '%E0%A4%A']) {
      await page.goto('about:blank');
      await page.goto(`/app#${hash}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    }
  });
}
