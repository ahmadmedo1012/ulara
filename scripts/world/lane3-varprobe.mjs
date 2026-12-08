import { chromium } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';
const HERE = '/home/z/my-project/ulara/scripts/world';
const mod = await tsImport(new URL(`file://${resolve(HERE, '../../frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
await seedSession(ctx, STUDENT_USER, { theme: 'light' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
const page = await ctx.newPage();
await page.goto('http://localhost:5173/student/messages', { waitUntil: 'networkidle', timeout: 25000 });
await page.waitForTimeout(300);
const out = await page.evaluate(() => {
  const chain = ['html', 'body', '.has-shell', '.main', '.content', '.content-inner', '.page', '.list-row'];
  const rows = [];
  for (const sel of chain) {
    const el = document.querySelector(sel);
    if (!el) { rows.push(`${sel}: NOT FOUND`); continue; }
    const cs = getComputedStyle(el);
    rows.push(`${sel}: --text=${cs.getPropertyValue('--text').trim()} --text-strong=${cs.getPropertyValue('--text-strong').trim()} --w-ink=${cs.getPropertyValue('--w-ink').trim()} color=${cs.color}`);
  }
  const hs = document.querySelector('.has-shell');
  rows.push(`has-shell class present: ${!!hs}, html class: ${document.documentElement.className}`);
  return rows.join('\n');
});
console.log(out);
await browser.close();
