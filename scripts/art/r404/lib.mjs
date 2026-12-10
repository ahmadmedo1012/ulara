/**
 * r404 lib — the shared boot for the standalone capture tools
 * (shoot / visual-smoke / motion-strip). Mirrors the e2e fixture
 * contract (fixtures/e2e.ts): intro-skip + core-count stub BEFORE
 * any app script, seedSession (role + theme) + installMockApi at the
 * context level, frozen clock on the page. No test runner involved.
 */
import { chromium } from '@playwright/test';

const FIX = '../../../frontend/tests/e2e/fixtures';
const { installMockApi, seedSession } = await import(`${FIX}/mock-transport.ts`);
const { ROLE_USERS, FIXED_NOW_ISO } = await import(`${FIX}/api-fixtures.ts`);

export { ROLE_USERS, FIXED_NOW_ISO };

export async function launch() {
  return chromium.launch();
}

/** Boot a mocked, signed-in context + first page for one role. */
export async function boot(browser, {
  baseURL = 'http://localhost:5173',
  role = 'STUDENT',
  theme = 'light',
  viewport = { width: 1440, height: 900 },
} = {}) {
  const user = ROLE_USERS[role];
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
  /* r405 closeout: seed the institution context too (the workspace
     pages read currentInstitution/memberships from the store; without
     it every /institution/* audit lands on the no-context sheet). */
  await seedSession(context, user, { theme, selectedInstitution: true });
  await installMockApi(context, { sessionUser: user, selectedInstitution: true });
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
    // Known non-app noise: favicon 404 in dev, sourcemap misses.
    if (/favicon|sourcemap|Failed to load resource.*(favicon|map)/i.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/** The r397 settle contract: content visible → fonts → 2×rAF. */
export async function settle(page, { timeout = 20000, extra = 700 } = {}) {
  await page
    .locator('h1, .content-inner')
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
