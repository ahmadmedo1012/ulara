import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

async function labelContrast(control: Locator) {
  return control.evaluate(async el => {
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await Promise.all(el.getAnimations().map(animation => animation.finished.catch(() => {})));
    // Normalize computed token colors (including modern CSS color spaces)
    // to sRGB before applying the relative-luminance formula.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d')!;
    const luminance = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
      if (alpha !== 255) throw new Error('The download CTA must use an opaque color pair');
      const linear = (n: number) => {
        const channel = n / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r!) + 0.7152 * linear(g!) + 0.0722 * linear(b!);
    };
    const { color, backgroundColor } = getComputedStyle(el);
    const foreground = luminance(color);
    const background = luminance(backgroundColor);
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });
}

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

const downloads = [
  { section: 'app-android', name: 'تنزيل APK', file: 'apk' },
  { section: 'app-ios', name: 'تنزيل IPA', file: 'ipa' },
] as const;

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} app sheet`, () => {
    test.use({ themeSeed: theme, colorScheme: theme });
    for (const width of [390, 1440]) {
      test(`the inline download labels stay legible when reached by Tab at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.goto('/app');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const controls = downloads.map(({ section, name }) =>
          page.locator(`section[aria-labelledby="${section}"]`).getByRole('link', { name }),
        );
        for (const control of controls) {
          await expect(control).toBeVisible({ timeout: 30_000 });
          expect(await labelContrast(control)).toBeGreaterThanOrEqual(4.5);
        }
        for (const [index, control] of controls.entries()) {
          for (let n = 0; n < 30 && !(await control.evaluate(el => el === document.activeElement)); n++) {
            await page.keyboard.press('Tab');
          }
          await expect(control).toBeFocused();
          expect(await control.evaluate(el => el.matches(':focus-visible'))).toBe(true);
          expect.soft(await labelContrast(control), `${downloads[index]!.file} focused label contrast`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  });
}
