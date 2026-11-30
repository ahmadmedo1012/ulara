import { chromium } from 'playwright';
import { installMockApi, seedSession } from '/home/rh2011/Projects/ULARA - اولارا/ulara-wsA/frontend/tests/e2e/fixtures/mock-transport.ts';
import { ROLE_USERS } from '/home/rh2011/Projects/ULARA - اولارا/ulara-wsA/frontend/tests/e2e/fixtures/api-fixtures.ts';

const base = 'http://127.0.0.1:4173';
const route = process.argv[2] ?? '/institution/access';
const role = (process.argv[3] ?? 'ADMIN') as keyof typeof ROLE_USERS;

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-LY' });
const user = ROLE_USERS[role];
await installMockApi(ctx, { sessionUser: user as never, selectedInstitution: process.env.SEED_INSTITUTION === '1' });
await seedSession(ctx, user as never, { theme: 'light', selectedInstitution: process.env.SEED_INSTITUTION === '1' });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE-ERR:', m.text().slice(0, 200)); });
page.on('pageerror', (e) => console.log('PAGE-ERR:', e.message.slice(0, 200)));
page.on('response', (res) => {
  const url = res.url();
  if (url.includes('/api/') && res.status() >= 400) console.log('API!', res.status(), url.replace(base, '').slice(0, 90));
});
await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
await page.waitForTimeout(3000);
const dump = await page.evaluate(() => {
  const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map((h) => `${h.tagName}: ${(h.textContent || '').trim().slice(0, 60)}`);
  const scope = document.querySelector('.content') || document.body;
  const text = (scope.textContent || '').replace(/\s+/g, ' ').slice(0, 1200);
  return { headings, text, url: location.href };
});
console.log('URL:', dump.url);
console.log('HEADINGS:', JSON.stringify(dump.headings, null, 1));
console.log('TEXT:', dump.text);
await page.screenshot({ path: '/tmp/d08-' + route.replaceAll('/', '_') + '.png', fullPage: true });
await browser.close();
