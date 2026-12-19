import { chromium } from '@playwright/test';
import { storageStateForRole } from '../frontend/tests/e2e/fixtures/auth-storage.ts';

const BASE = 'http://localhost:3000';
const state = await storageStateForRole('STUDENT');
for (const c of state.cookies) {
  c.secure = false; c.httpOnly = false; c.sameSite = 'Lax';
  c.domain = new URL(BASE).hostname; c.path = '/api/v1/auth';
}
const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: state, viewport: { width: 1440, height: 900 } });
ctx.on('response', (r) => {
  if (r.url().includes('/api/')) console.log('RES', r.status(), r.request().method(), r.url().replace(BASE, ''));
});
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('ERR:', m.text().slice(0, 180)); });
await ctx.route('**/api/v1/auth/refresh', (route) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: { user: state.origins[0]?.localStorage ? JSON.parse(localStorageSeed()) : null } }),
  }).catch(() => {}),
);
function localStorageSeed() { return localStorage.getItem('seed'); }
await page.goto(BASE + '/student/dashboard', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2000);
console.log('landed:', page.url());
await browser.close();
