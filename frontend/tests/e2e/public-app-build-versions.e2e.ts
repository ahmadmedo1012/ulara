import type { BrowserContext } from '@playwright/test';
import { expect, test } from './fixtures/e2e';
import { installMockApi } from './fixtures/mock-transport';

async function setStatus(context: BrowserContext, fields: Record<string, string | number | null>) {
  await installMockApi(context, {
    sessionUser: null,
    overrides: [{ method: 'GET', path: '/status', json: { data: { ok: true, buildId: 'version-spec', ...fields } } }],
  });
}

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`a build-number-only minimum is shown as such at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await setStatus(context, { minVersionCode: 1000043, latestVersionCode: 1000044, minAppVersion: null, latestAppVersion: null });
    await page.goto('/app');
    const section = page.locator('section[aria-labelledby="app-min-version"]');
    await expect(section).toContainText('الحد الأدنى لرقم البناء: 1000043', { timeout: 3_000 });
    await expect(section).toContainText('أحدث رقم بناء يعلنه الخادم: 1000044');
    await expect(section).not.toContainText('لا حدّ أدنى مفروض حاليًا');
    await expect(section).not.toContainText('v1000044');
    await expect(page.locator('section[aria-labelledby="app-android"]').first()).not.toContainText('1000044');
    if (process.env.ULARA_PUBLIC_WAVE4_CAPTURES) {
      await section.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE4_CAPTURES}/build-floor-${width}.png` });
    }
  });
}

test('build numbers and display versions remain separately labeled', async ({ page, context }) => {
  await setStatus(context, { minVersionCode: 1000043, latestVersionCode: 1000044, minAppVersion: '1.0.0', latestAppVersion: '1.0.1' });
  await page.goto('/app');
  const section = page.locator('section[aria-labelledby="app-min-version"]');
  await expect(section).toContainText('الحد الأدنى لرقم البناء: 1000043', { timeout: 3_000 });
  await expect(section).toContainText('الحد الأدنى لإصدار التطبيق عند تعذّر مقارنة رقم البناء: 1.0.0');
  await expect(section).toContainText('أحدث رقم بناء يعلنه الخادم: 1000044');
  await expect(section).toContainText('أحدث إصدار يعلنه الخادم: v1.0.1');
});

test('semver-only floor continues to render', async ({ page, context }) => {
  await setStatus(context, { minAppVersion: '1.0.0', latestAppVersion: '1.0.1' });
  await page.goto('/app');
  const section = page.locator('section[aria-labelledby="app-min-version"]');
  await expect(section).toContainText('الخادم يفرض الآن حدًا أدنى 1.0.0');
  await expect(section).not.toContainText('لا حدّ أدنى مفروض حاليًا');
  await expect(section).not.toContainText('رقم بناء');
});

test('a server without either floor is described as having no minimum', async ({ page, context }) => {
  await setStatus(context, { minVersionCode: null, minAppVersion: null, latestVersionCode: 1000044 });
  await page.goto('/app');
  const section = page.locator('section[aria-labelledby="app-min-version"]');
  await expect(section).toContainText('لا حدّ أدنى مفروض حاليًا');
});
