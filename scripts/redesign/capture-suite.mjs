/**
 * capture-suite.mjs — the redesign visual verification harness (v3).
 *
 * Boot contract for a multi-membership demo account:
 *  - loginRole() performs the REAL login + select-institution commit
 *    and returns the CONTEXT-BEARING session (user + accessToken).
 *  - the storageState seeds ula-auth (user + context fields; the
 *    accessToken is memory-only by design) and the de-Secured refresh
 *    cookie.
 *  - the boot's queries fire without a Bearer → 401 → the app's own
 *    tryRefresh runs; the harness pins that ONE endpoint to return the
 *    committed session (a multi-membership account always refreshes
 *    context-less against the real backend, which would end the
 *    session at the 403 boundary — the app's designed behavior).
 *  - every page request is otherwise REAL; navigation rides the SPA
 *    history (pushState + popstate) so no reload ever consumes a
 *    refresh round.
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { loginRole, authStorageJson } from '../../frontend/tests/e2e/fixtures/auth-storage.ts';

const TAG = process.argv.includes('--tag') ? process.argv[process.argv.indexOf('--tag') + 1] : 'after';
const BASE = process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:3000';
const OUT = `/home/z/my-project/study/${TAG}`;
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  ['student-dashboard', '/student/dashboard'],
  ['student-courses', '/student/courses'],
  ['student-schedule', '/student/schedule'],
  ['student-library', '/student/library'],
  ['student-messages', '/student/messages'],
  ['student-profile', '/student/profile'],
  ['student-settings', '/settings'],
  ['student-calendar', '/student/calendar'],
];

const VIEWPORTS = [
  ['1440', 1440, 900],
  ['768', 768, 1024],
  ['390', 390, 844],
];

async function spaNavigate(page, route) {
  await page.evaluate((r) => {
    window.history.pushState({}, '', r);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, route);
  await page.waitForTimeout(1600);
}

console.log('logging in via the real API…');
const session = await loginRole('STUDENT');
const storageState = {
  cookies: [
    {
      name: 'ulara_refresh',
      value: 'harness-pinned-refresh',
      domain: new URL(BASE).hostname,
      path: '/api/v1/auth',
      expires: -1,
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    },
  ],
  origins: [
    {
      origin: BASE,
      localStorage: [{ name: 'ula-auth', value: authStorageJson(session) }],
    },
  ],
};
console.log('session ready. capturing…');

const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  for (const [vwLabel, width, height] of VIEWPORTS) {
    const context = await browser.newContext({
      storageState,
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    await context.addInitScript((t) => {
      localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: t, modeUpdatedAt: Date.now() }, version: 2 }));
    }, theme);
    const page = await context.newPage();
    // pin the refresh endpoint to the committed context session
    await context.route('**/api/v1/auth/refresh', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { user: session.user, accessToken: session.accessToken } }),
      }),
    );
    try {
      await page.goto(BASE + '/student/dashboard', { waitUntil: 'networkidle', timeout: 45000 });
      await page.waitForTimeout(1600);
      const url = page.url();
      if (!url.includes('/student/dashboard')) {
        console.log(`BOOT FAILED ${vwLabel}-${theme}: landed on ${url}`);
        await context.close();
        continue;
      }
      await page.screenshot({ path: `${OUT}/student-dashboard-${vwLabel}-${theme}.png` });
      console.log(`ok student-dashboard-${vwLabel}-${theme} (boot)`);
      for (const [name, route] of ROUTES.slice(1)) {
        await spaNavigate(page, route);
        const onRoute = page.url().includes(route);
        await page.screenshot({ path: `${OUT}/${name}-${vwLabel}-${theme}.png` });
        console.log(`${onRoute ? 'ok' : 'ROUTE?'} ${name}-${vwLabel}-${theme}`);
      }
      if (vwLabel === '390') {
        await spaNavigate(page, '/student/dashboard');
        const btn = page.getByRole('button', { name: 'فتح القائمة' }).first();
        if (await btn.count()) {
          await btn.click();
          await page.waitForTimeout(700);
          await page.screenshot({ path: `${OUT}/drawer-390-${theme}.png` });
          console.log(`ok drawer-390-${theme}`);
        }
      }
    } catch (e) {
      console.log(`FAIL ${vwLabel}-${theme}: ${String(e).slice(0, 120)}`);
    }
    await context.close();
  }
}
await browser.close();
console.log('done →', OUT);
