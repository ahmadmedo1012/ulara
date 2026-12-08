/** lane3-dash-cls.mjs — sample dashboard section heights pending→resolved. */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const mod = await tsImport(new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;
const STUDENT = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
await seedSession(ctx, STUDENT, { theme: 'light' });
await installMockApi(ctx, { sessionUser: STUDENT });
const page = await ctx.newPage();
await page.goto('http://localhost:5173/student/dashboard', { waitUntil: 'commit' });
for (let i = 0; i < 14; i++) {
  await page.waitForTimeout(200);
  const h = await page.evaluate(() => {
    const secs = [...document.querySelectorAll('section.dash-section')].map((s) => Math.round(s.getBoundingClientRect().height));
    const mom = document.querySelector('.dash-momentum');
    const grid = document.querySelector('.grid-2-1');
    const hero = document.querySelector('.stu-hero, .dash-resume-card');
    return {
      t: performance.now() | 0,
      page: document.querySelector('.content')?.scrollHeight,
      hero: hero ? Math.round(hero.getBoundingClientRect().height) : null,
      sections: secs,
      mom: mom ? Math.round(mom.getBoundingClientRect().height) : null,
      grid: grid ? Math.round(grid.getBoundingClientRect().height) : null,
    };
  }).catch(() => null);
  if (h) console.log(JSON.stringify(h));
}
await browser.close();
