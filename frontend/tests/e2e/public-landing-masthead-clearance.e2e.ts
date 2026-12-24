import { expect, test } from './fixtures/e2e';

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

const cases = [
  [1440, 800, 'reduce'],
  [1440, 844, 'reduce'],
  [390, 844, 'reduce'],
  [1440, 800, 'no-preference'],
] as const;

for (const [width, height, motion] of cases) {
  test(`masthead glyph clears the fixed header at ${width}×${height} (${motion})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto('/');
    const masthead = page.locator('.tl-hero-name > span');
    await expect(masthead).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const clip = await masthead.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const first = range.getClientRects()[0]!;
      const size = parseFloat(getComputedStyle(el).fontSize);
      const top = Math.max(0, Math.floor(first.top - size * .32));
      const left = Math.max(0, Math.floor(first.left));
      const right = Math.min(innerWidth, Math.ceil(first.right));
      // One band from above the line box to the upper half of the first
      // line captures both the Arabic marks and a little of the glyph body.
      return { x: left, y: top, width: right - left, height: Math.ceil(first.top + size * .46) - top };
    });
    const live = await page.screenshot({ clip, scale: 'css' });
    const control = await page.screenshot({ clip, scale: 'css', style: '.tl-header { visibility: hidden !important; }' });
    const paint = await page.evaluate(async ({ actual, headerHidden }) => {
      async function pixels(data: string) {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      }
      const [shown, unobscured] = await Promise.all([pixels(actual), pixels(headerHidden)]);
      let ink = 0;
      let lost = 0;
      for (let i = 0; i < unobscured.length; i += 4) {
        const channels = [unobscured[i]!, unobscured[i + 1]!, unobscured[i + 2]!];
        if (Math.min(...channels) <= 190 || Math.max(...channels) - Math.min(...channels) >= 32) continue;
        ink++;
        if (Math.max(...channels.map((value, channel) => Math.abs(value - shown[i + channel]!))) > 80) lost++;
      }
      return { ink, lost };
    }, { actual: live.toString('base64'), headerHidden: control.toString('base64') });
    await info.attach('visible masthead', { body: live, contentType: 'image/png' });
    await info.attach('header hidden control', { body: control, contentType: 'image/png' });
    if (process.env.ULARA_PUBLIC_WAVE6_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE6_CAPTURES}/masthead-fixed-${width}x${height}-${motion}.png` });
    }
    expect(paint.ink, 'reference crop contains visible masthead ink').toBeGreaterThan(100);
    expect(paint.lost, 'fixed header must not cover reference masthead ink').toBe(0);
  });
}
