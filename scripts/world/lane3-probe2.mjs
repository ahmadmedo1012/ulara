import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { tsImport } from 'tsx/esm/api';
const ROOT = '/home/z/my-project/ulara';
const mod = await tsImport(new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const PROBES = [
  ['/community', ['.pf-stat-value', '.pf-stat', '.badge.green', '.chip', '.pf-filterbar', '.sg-flag', '.cp-chip', '[class*="loading"]']],
  ['/competitions', ['.pf-stat-value', '.badge', '.pf-filterbar', '.filter-pill', '.chip']],
  ['/student/messages', ['.msg-day-group', '.r319s-chip', '[class*="dot"]', '.sg-flag']],
];
const browser = await chromium.launch();
for (const [path, sels] of PROBES) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  await seedSession(ctx, STUDENT_USER, { theme: 'light' });
  await installMockApi(ctx, { sessionUser: STUDENT_USER });
  const page = await ctx.newPage();
  await page.goto('http://localhost:5173' + path, { waitUntil: 'networkidle', timeout: 25000 });
  await page.waitForTimeout(400);
  console.log(`\n===== ${path} =====`);
  for (const sel of sels) {
    const rows = await page.evaluate((sel) => {
      const els = [...document.querySelectorAll(sel)].slice(0, 4);
      return els.map((el) => {
        const cs = getComputedStyle(el);
        return `${el.className.toString().slice(0, 40)} :: "${(el.textContent||'').trim().slice(0,22)}" color=${cs.color} bg=${cs.backgroundColor} r=${cs.borderTopLeftRadius}`;
      });
    }, sel);
    if (!rows.length) { console.log(`  ${sel}: NONE`); continue; }
    for (const r of rows) console.log(`  ${sel} → ${r}`);
  }
  await ctx.close();
}
await browser.close();
