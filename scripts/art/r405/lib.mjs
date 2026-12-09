/**
 * r405 lib — the shared boot for the PUBLIC capture tools
 * (ember-public · Agent 2). Mirrors the r404 lib but for the guest
 * surface: no session is seeded (public routes), the mock transport
 * still answers the public GETs (colleges family), the theme is
 * forced pre-paint via the same zustand-persist seed the e2e
 * harness uses, and the clock is frozen for stable dates.
 */
import { chromium } from '@playwright/test';

const FIX = '../../../frontend/tests/e2e/fixtures';
const { installMockApi, seedSession } = await import(`${FIX}/mock-transport.ts`);
const { ROLE_USERS, FIXED_NOW_ISO } = await import(`${FIX}/api-fixtures.ts`);

export { FIXED_NOW_ISO };

export async function launch() {
  return chromium.launch();
}

/** Boot a GUEST context (or a seeded role when `role` is given) for
 *  one theme/viewport. The mock API answers the public colleges GETs. */
export async function boot(browser, {
  baseURL = 'http://localhost:5173',
  role = null,           // null = guest; 'STUDENT' seeds a student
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
  const user = role ? ROLE_USERS[role] : null;
  await seedSession(context, user, { theme });
  await installMockApi(context, { sessionUser: user });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_NOW_ISO);
  return { context, page, user };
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

/** The settle contract: content visible → fonts → 2×rAF → grace. */
export async function settle(page, { timeout = 20000, extra = 700 } = {}) {
  await page
    .locator('h1, .content-inner, main')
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

/** Wake a WINDOW-scrolled page so content-visibility sections and the
 *  world reveal engine (data-w2-reveal, initWorldReveal) arm before a
 *  fullPage capture — the public pages scroll the window, not .content. */
export async function wake(page) {
  await page.evaluate(async () => {
    const el = document.scrollingElement || document.documentElement;
    el.scrollTop = el.scrollHeight;
    await new Promise((r) => setTimeout(r, 350));
    el.scrollTop = 0;
    await new Promise((r) => setTimeout(r, 250));
  });
}
