import { chromium } from '@playwright/test';
import { storageStateForRole } from '../frontend/tests/e2e/fixtures/auth-storage.ts';

const BASE = 'http://localhost:3000';
const state = await storageStateForRole('STUDENT');
for (const c of state.cookies) {
  c.secure = false; c.httpOnly = false; c.sameSite = 'Lax';
  c.domain = new URL(BASE).hostname; c.path = '/api/v1/auth';
}
console.log('cookies:', JSON.stringify(state.cookies.map(c => ({ name: c.name, domain: c.domain, path: c.path }))));
console.log('ula-auth len:', state.origins[0]?.localStorage[0]?.value.length);
const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: state, viewport: { width: 1440, height: 900 } });
ctx.on('response', (r) => {
  if (r.url().includes('/api/')) console.log(r.status(), r.request().method(), r.url().replace(BASE, ''));
});
ctx.on('response', (r) => {
  if (r.url().includes('/api/')) console.log('RES', r.status(), r.request().method(), r.url().replace(BASE, ''));
});
const page = await ctx.newPage();
await ctx.addInitScript(() => {
  const v = localStorage.getItem('ula-auth');
  console.log('SEED-AT-BOOT:', v ? v.slice(0, 150) : 'NULL');
});
page.on('console', (m) => { if (m.text().startsWith('SEED-AT-BOOT') || m.type() === 'error') console.log('PAGE:', m.text().slice(0, 200)); });
page.on('request', (r) => { if (r.url().includes('/api/')) console.log('REQ', r.method(), r.url().replace(BASE, '')); });
await page.goto(BASE + '/student/dashboard', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
await page.waitForTimeout(2000);
console.log('landed:', page.url());
console.log('ula-auth in LS:', await page.evaluate(() => (localStorage.getItem('ula-auth') || 'NULL').slice(0, 120)));
await browser.close();
