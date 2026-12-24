import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

async function expectBelowHeader(target: Locator) {
  await expect(target).toBeVisible();
  await expect.poll(() => target.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const header = document.querySelector('header')!.getBoundingClientRect();
    return box.top >= header.bottom && box.top <= header.bottom + 170;
  }), { timeout: 3_000 }).toBe(true);
}

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`opening a shared app link lands at the iOS section at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/app#app-ios');
    await expect(page).toHaveURL(/\/app#app-ios$/);
    await expectBelowHeader(page.locator('#app-ios'));
    if (process.env.ULARA_PUBLIC_WAVE4_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE4_CAPTURES}/fragment-${width}.png` });
    }
  });
}

test('in-page fragment activation retains focus and browser history', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto('/app');
  await page.locator('.r405-toc a[href="#app-ios"]').press('Enter');
  await expect(page).toHaveURL(/\/app#app-ios$/);
  await expectBelowHeader(page.locator('#app-ios'));
  await expect(page.locator('#app-ios')).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/app$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/app#app-ios$/);
  await expectBelowHeader(page.locator('#app-ios'));
});

test('an unrecognized or malformed fragment still opens the public document', async ({ page }) => {
  for (const hash of ['missing-public-section', '%E0%A4%A']) {
    await page.goto(`/app#${hash}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  }
});
