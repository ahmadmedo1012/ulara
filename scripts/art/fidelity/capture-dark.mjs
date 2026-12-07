import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const BASE = process.env.R397_BASE_URL || 'http://127.0.0.1:4318';
const OUT = process.env.HOME + '/ulara-evidence/r397/dark';
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.addInitScript(() => localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: 'dark', modeUpdatedAt: 1 }, version: 2 })));
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const start = page.getByRole('button', { name: /تجربة أولاً|ابدأ الآن/ }).first();
if (await start.count()) { try { await start.click({ timeout: 3000 }); } catch {} }
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}/t0-entry-desktop.png` });
const dots = page.locator('.exp-rail button, [class*="rail"] button');
const n = await dots.count();
for (const i of [7, 15, 22]) {
  if (i < n) { await dots.nth(i).click().catch(() => {}); await page.waitForTimeout(1800); }
  await page.screenshot({ path: `${OUT}/t0-ch${String(i).padStart(2, '0')}-desktop.png` });
}
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', reducedMotion: 'reduce' });
const page2 = await ctx2.newPage();
await page2.addInitScript(() => localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: 'dark', modeUpdatedAt: 1 }, version: 2 })));
await page2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const s2 = page2.getByRole('button', { name: /تجربة أولاً|ابدأ الآن/ }).first();
if (await s2.count()) { try { await s2.click({ timeout: 3000 }); } catch {} }
await page2.waitForTimeout(2500);
await page2.screenshot({ path: `${OUT}/t0-entry-mobile.png` });
const dots2 = page2.locator('.exp-rail button, [class*="rail"] button');
const n2 = await dots2.count();
for (const i of [7, 22]) {
  if (i < n2) { await dots2.nth(i).click().catch(() => {}); await page2.waitForTimeout(1800); }
  await page2.screenshot({ path: `${OUT}/t0-ch${String(i).padStart(2, '0')}-mobile.png` });
}
console.log(JSON.stringify({ dots: n, dots2: n2, pageErrors: errs }));
await browser.close();
