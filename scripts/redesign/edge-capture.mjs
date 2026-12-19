import { chromium } from '@playwright/test';
import { loginRole, authStorageJson } from '../../frontend/tests/e2e/fixtures/auth-storage.ts';
const BASE = 'http://localhost:3000';
const session = await loginRole('STUDENT');
const storageState = { cookies: [{ name: 'ulara_refresh', value: 'x', domain: 'localhost', path: '/api/v1/auth', expires: -1, httpOnly: true, secure: false, sameSite: 'Lax' }], origins: [{ origin: BASE, localStorage: [{ name: 'ula-auth', value: authStorageJson(session) }] }] };
const browser = await chromium.launch();
for (const [label, w, h, theme] of [['320-light', 320, 700, 'light'], ['320-dark', 320, 700, 'dark'], ['1920-light', 1920, 1080, 'light'], ['1920-dark', 1920, 1080, 'dark']]) {
  const ctx = await browser.newContext({ storageState, viewport: { width: w, height: h } });
  await ctx.addInitScript((t) => localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: t, modeUpdatedAt: Date.now() }, version: 2 })), theme);
  const page = await ctx.newPage();
  await ctx.route('**/api/v1/auth/refresh', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { user: session.user, accessToken: session.accessToken } }) }));
  await page.goto(BASE + '/student/dashboard', { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.screenshot({ path: `/home/z/my-project/study/after/edge-${label}.png` });
  console.log(`${label}: overflow-x = ${overflow}px`);
  await ctx.close();
}
await browser.close();
