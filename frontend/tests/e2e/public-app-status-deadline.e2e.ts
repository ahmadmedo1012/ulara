import { expect, test } from './fixtures/e2e';

const loading = 'جارٍ قراءة حالة الخادم…';
const unavailable = 'تعذّر قراءة حالة الإصدارات الآن';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`a stalled status request gives existing unavailable guidance at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.install();
    let release!: () => void;
    const hold = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/v1/status', async route => {
      await hold;
      await route.fulfill({ json: { data: { latestVersionCode: 42 } } }).catch(() => {});
    });
    try {
      await page.goto('/app#app-min-version');
      const status = page.locator('section[aria-labelledby="app-min-version"]');
      await expect(status).toContainText(loading);
      await page.clock.fastForward(7_000);
      await expect(status).toContainText(loading);
      await page.clock.fastForward(4_000);
      await expect(status).toContainText(unavailable, { timeout: 2_000 });
      release();
      await expect(status).not.toContainText('42');
      if (process.env.ULARA_PUBLIC_WAVE8_CAPTURES) {
        await status.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE8_CAPTURES}/status-timeout-${width}.png` });
      }
    } finally {
      release();
    }
  });

  test(`a rejected status response uses the same guidance at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route('**/api/v1/status', route => route.fulfill({ status: 503 }));
    await page.goto('/app');
    const status = page.locator('section[aria-labelledby="app-min-version"]');
    await expect(status).toContainText(unavailable, { timeout: 4_000 });
  });
}
