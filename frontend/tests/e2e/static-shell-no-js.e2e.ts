import { expect, test } from '@playwright/test';

const stylesheet = '/assets/ulara-no-js-v1.css';
const note = 'منصّة أُلارا تحتاج تشغيل الجافاسكربت في المتصفح لتعمل.';

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test.describe(`static shell at ${viewport.width}px`, () => {
    test.use({ viewport });

    test.describe('when JavaScript is disabled', () => {
      test.use({ javaScriptEnabled: false });

      test('exposes the Arabic fallback above the decorative boot plate', async ({ page }) => {
        const sheet = page.waitForResponse((response) => new URL(response.url()).pathname === stylesheet);
        await page.goto('/');
        expect((await sheet).ok()).toBe(true);
        const fallback = page.locator('.ula-noscript-note');
        await expect(fallback).toBeVisible();
        await expect(fallback).toContainText(note);
        await expect(page.locator('.ula-boot-plate')).toBeHidden();
        await expect(fallback).toHaveAttribute('lang', 'ar');
        await expect(fallback).toHaveAttribute('dir', 'rtl');
      });
    });

    test('does not fetch the no-JS stylesheet during normal boot', async ({ page }) => {
      const requestedStyles: string[] = [];
      page.on('request', (request) => {
        if (request.resourceType() === 'stylesheet') requestedStyles.push(new URL(request.url()).pathname);
      });
      // Freeze boot before the application entry executes, not by disabling JavaScript.
      await page.route('**/*', (route) => route.request().resourceType() === 'script' ? route.abort() : route.continue());
      await page.goto('/');
      await expect(page.locator('.ula-boot-plate')).toBeVisible();
      await expect(page.locator('.ula-noscript-note')).toHaveCount(0);
      expect(requestedStyles).not.toContain(stylesheet);
    });
  });
}
