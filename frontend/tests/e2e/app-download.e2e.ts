/**
 * app-download.e2e.ts — r378 WP2 (D02): the /app distribution sheet,
 * tested the way the owner uses it — on an Android phone.
 *
 * The register's D02 evidence: the page rendered but the owner said it
 * «does not work». The measurable contract this spec pins, under a real
 * Pixel 7 device emulation (mobile viewport, touch, Chrome UA):
 *
 *   1. THE DOWNLOAD IS REAL — tapping «تنزيل APK» really fetches the
 *      rolling-«latest» APK: 200 (or 206 for a ranged request) with
 *      Content-Type application/vnd.android.package-archive. The body is
 *      cancelled right after the headers — the spec never moves 112MB.
 *   2. THE FACTS ARE THERE — exact size, the full SHA-256 fingerprint
 *      and the version render (the build-time facts the page bakes in).
 *   3. THE QR IS TRUE — the SVG beside the button really decodes to the
 *      direct APK URL (jsQR over the rendered pixels, not trust).
 *   4. THE SHEET IS CLEAN — one h1, every control ≥44px, zero console
 *      errors, and the live-version seat degrades honestly when
 *      /status answers without latestAppVersion (the fixture mirrors
 *      today's production shape) and shows it when the server publishes
 *      one (override route).
 *
 * Network: this spec hits the real GitHub release (rate-limit-free
 * download endpoints, no API). CI runners reach it; the dev preview
 * serves the page itself.
 */
import { test, expect, devices } from '@playwright/test';
import jsQR from 'jsqr';
import { installMockApi, ok, type MockRouteDef } from './fixtures/mock-transport';

const APK_URL = 'https://github.com/ahmadmedo1012/ulara/releases/latest/download/ulara.apk';

/* the noise the dev server legitimately prints (the sweep's filter) */
const NOT_APP_NOISE = /vite|React DevTools|Download the React/i;

/* device emulation must be declared at the top level (Playwright's rule
 * for context options carried through test.use) */
test.use({ ...devices['Pixel 7'] });

test.describe('/app — the distribution sheet (Pixel 7 · Android Chrome)', () => {

  test('tapping the button really fetches the signed APK (200 + android package mime)', async ({ page, context }) => {
    await installMockApi(context, { sessionUser: null });
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !NOT_APP_NOISE.test(m.text())) errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    /* never move the 112MB body: cancel the download the moment it starts */
    page.on('download', (d) => { void d.cancel().catch(() => {}); });

    await page.goto('/app');
    await expect(page.locator('h1')).toHaveCount(1);

    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('ulara.apk') && (r.status() === 200 || r.status() === 206),
        { timeout: 45_000 },
      ),
      page.getByRole('link', { name: 'تنزيل APK' }).first().click(),
    ]);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/vnd.android.package-archive');

    /* a ranged GET (what a resuming downloader sends) answers 206 */
    const ranged = await context.request.get(APK_URL, { headers: { Range: 'bytes=0-1023' } });
    expect(ranged.status()).toBe(206);
    expect(ranged.headers()['content-type']).toContain('application/vnd.android.package-archive');

    expect(errors, errors.join(' | ')).toEqual([]);
  });

  test('the file facts render: exact size, the full SHA-256, the version', async ({ page, context }) => {
    await installMockApi(context, { sessionUser: null });
    await page.goto('/app');

    /* the row locators key on the LABEL cell exactly — the value text
     * also says «الإصدار» inside «المرفق بالإصدار» on the sha row.
     * r427: the locators scope to the ANDROID facts rail — since r424-a
     * (78628f71) the page renders a SECOND rail (honest iOS SideStore
     * facts) whose rows carry the same «الإصدار»/«حجم الملف» labels,
     * and an unscoped locator resolves to 2 elements (strict violation). */
    const androidRail = page.locator('dl[aria-label="حقائق ملف التنزيل"]');
    const versionRow = androidRail.locator('.p369-rail-row').filter({
      has: page.locator('.p369-rail-label', { hasText: /^الإصدار$/ }),
    });
    const sizeRow = androidRail.locator('.p369-rail-row').filter({
      has: page.locator('.p369-rail-label', { hasText: /^حجم الملف$/ }),
    });
    /* the size — a megabyte value AND the exact byte count (Latin digits) */
    await expect(sizeRow).toContainText(/ميغابايت/);
    await expect(sizeRow).toContainText(/\(1\d{2},\d{3},\d{3} bytes\)/);

    /* the fingerprint — all 64 hex characters, LTR, breakable, complete
       (scoped to the android rail — the iOS rail carries its own sha) */
    const sha = await androidRail.locator('.p369-rail-sha').textContent();
    expect(sha?.trim()).toMatch(/^[0-9a-f]{64}$/);

    /* the version seat — the fixture mirrors today's /status (no
     * latestAppVersion), so the build-time value shows with its honest
     * «من آخر بناء» label; the facts never invent a number. */
    await expect(versionRow).toContainText(/v\d+\.\d+\.\d+/);
  });

  test('the live version seat: /status latestAppVersion wins when the server publishes it', async ({ page, context }) => {
    const statusRoute: MockRouteDef = {
      method: 'GET',
      path: '/status',
      json: ok({
        ok: true,
        buildId: 'spec-build',
        minAppVersion: null,
        latestAppVersion: '9.9.9',
        updateUrl: null,
      }),
    };
    await installMockApi(context, { sessionUser: null, overrides: [statusRoute] });
    await page.goto('/app');
    /* r427: scoped to the ANDROID rail (the iOS facts rail shares the
     * row grammar since r424-a — an unscoped locator matches twice). */
    const row = page
      .locator('dl[aria-label="حقائق ملف التنزيل"]')
      .locator('.p369-rail-row')
      .filter({
        has: page.locator('.p369-rail-label', { hasText: /^الإصدار$/ }),
      });
    await expect(row).toContainText('v9.9.9');
    /* the live value carries no «من آخر بناء» hedge — it IS the server's word */
    await expect(row).not.toContainText('من آخر بناء');
  });

  test('the QR really encodes the direct APK URL (decoded from the rendered pixels)', async ({ page, context }) => {
    await installMockApi(context, { sessionUser: null });
    await page.goto('/app');

    /* the QR image is lazy — bring it on screen and wait for the decode
     * bitmap before sampling pixels. */
    const qrImg = page.locator('img[src*="qr-apk"]');
    await qrImg.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const img = document.querySelector('img[src*="qr-apk"]') as HTMLImageElement | null;
      return !!img && img.complete && img.naturalWidth > 0;
    });
    const pixels = await page.evaluate(() => {
      const img = document.querySelector('img[src*="qr-apk"]') as HTMLImageElement | null;
      if (!img || !img.complete) return null;
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return { data: Array.from(d.data), width: d.width, height: d.height };
    });
    expect(pixels).not.toBeNull();
    const code = jsQR(new Uint8ClampedArray(pixels!.data), pixels!.width, pixels!.height);
    expect(code?.data).toBe(APK_URL);
  });

  test('one h1, every control ≥44px, zero console errors', async ({ page, context }) => {
    await installMockApi(context, { sessionUser: null });
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !NOT_APP_NOISE.test(m.text())) errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/app');
    await expect(page.locator('h1')).toHaveCount(1);

    const tooSmall = await page.evaluate(() => {
      const controls = document.querySelectorAll('a.btn, button, .w369-btn');
      return [...controls]
        .map((el) => ({ t: (el.textContent || '').trim().slice(0, 24), h: el.getBoundingClientRect().height }))
        .filter((c) => c.h > 0 && c.h < 44);
    });
    expect(tooSmall, JSON.stringify(tooSmall)).toEqual([]);

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight }));
    await page.waitForTimeout(400);
    expect(errors, errors.join(' | ')).toEqual([]);
  });
});
