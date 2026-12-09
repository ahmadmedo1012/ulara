/**
 * r405 public-lib — the guest boot for the PUBLIC landing tools
 * (agent 1 · ember-landing). Mirrors the r404 lib contract but WITHOUT
 * a seeded session: `/` stays the guest surface (a seeded user would be
 * redirected to their dashboard). Intro-skip + core-count stub BEFORE
 * any app script, mock transport (guest) at the context level, frozen
 * clock on the page. No test runner involved.
 */
import { chromium } from '@playwright/test';

const FIX = '../../../frontend/tests/e2e/fixtures';
const { installMockApi, seedSession } = await import(`${FIX}/mock-transport.ts`);
const { FIXED_NOW_ISO } = await import(`${FIX}/api-fixtures.ts`);

export { FIXED_NOW_ISO };

export function launch() {
  return chromium.launch();
}

/** Boot a mocked GUEST context + first page on the public surface. */
export async function bootGuest(browser, {
  baseURL = 'http://localhost:5173',
  theme = 'light',
  viewport = { width: 1440, height: 900 },
} = {}) {
  const context = await browser.newContext({
    baseURL,
    viewport,
    timezoneId: 'UTC',
    colorScheme: theme === 'dark' ? 'dark' : 'light',
  });
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('ulara-intro-skip', '1');
      try {
        Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', {
          configurable: true,
          get: () => 8,
        });
      } catch { /* non-configurable engine */ }
    } catch { /* storage denied */ }
  });
  await installMockApi(context, {});
  /* the app's theme store defaults to LIGHT regardless of the UA's
     color scheme — seed the persisted `ulara-theme` key for a real
     dark capture (one-shot; a guest theme seed, no user). */
  if (theme === 'dark') await seedSession(context, null, { theme: 'dark' });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_NOW_ISO);
  return { context, page };
}

/** Collect page errors + console errors (noise-filtered). */
export function listenErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/favicon|sourcemap|Failed to load resource.*(favicon|map)/i.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/** The landing settle: h1 visible → fonts → 2×rAF → count-ups finish. */
export async function settle(page, { timeout = 20000, extra = 1700 } = {}) {
  await page
    .locator('h1')
    .first()
    .waitFor({ state: 'visible', timeout })
    .catch(() => undefined);
  await page.evaluate(() =>
    document.fonts.ready.then(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    ),
  );
  if (extra > 0) await page.waitForTimeout(extra);
}

/** Wake the lazy bands (content-visibility) bottom→top, then read the
 *  document height for deterministic stitching. */
export async function wake(page) {
  return page.evaluate(async () => {
    const el = document.scrollingElement ?? document.documentElement;
    el.scrollTop = el.scrollHeight;
    await new Promise((r) => setTimeout(r, 400));
    el.scrollTop = 0;
    await new Promise((r) => setTimeout(r, 300));
    return { sh: el.scrollHeight, ch: el.clientHeight };
  });
}
