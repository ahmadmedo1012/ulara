/** lane3-census2.mjs — capture the remaining student surfaces. */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = resolve(ROOT, 'docs/world/lane3/census');
mkdirSync(OUT, { recursive: true });

const mod = await tsImport(new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;

const BASE = 'http://localhost:5173';
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const TEACHER_USER = { id: 'usr_e2e_teacher', email: 'teacher@zu.edu.ly', firstName: 'ليلى', lastName: 'الفيتوري', role: 'TEACHER', avatarColor: '#8b5cf6', avatarInitials: 'لف', scopeFacultyId: null };

const ROUTES = {
  student: [
    ['/student/messages', 'messages'],
    ['/student/alerts', 'alerts'],
    ['/student/ai', 'ai'],
    ['/student/profile', 'profile'],
    ['/student/catalog', 'catalog'],
    ['/student/live', 'live'],
    ['/student/matrix', 'matrix'],
    ['/student/research', 'research'],
    ['/training', 'training'],
    ['/student/labs', 'labs'],
    ['/student/mooc', 'mooc'],
    ['/student/jobs', 'jobs'],
    ['/student/payment', 'payment'],
    ['/student/webinars', 'webinars'],
    ['/student/skills', 'skills'],
    ['/student/gamification', 'gamification'],
    ['/student/downloads', 'downloads'],
    ['/student/university', 'university'],
    ['/student/social', 'social'],
    ['/student/map', 'map'],
    ['/student/ar', 'ar'],
    ['/community', 'community'],
    ['/competitions', 'competitions'],
    ['/achievements', 'achievements'],
    ['/document', 'document'],
  ],
};

const VIEWPORTS = [[390, 'm'], [768, 't'], [1440, 'd']];
const THEMES = ['light', 'dark'];
const browser = await chromium.launch();

for (const [path, name] of ROUTES.student) {
  for (const [w, ws] of VIEWPORTS) {
    for (const theme of THEMES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : w === 768 ? 1024 : 900 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
      try {
        await ctx.addInitScript(() => {
          try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
          try { Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => 8 }); } catch {}
        });
        const user = STUDENT_USER;
        await seedSession(ctx, user, { theme });
        await installMockApi(ctx, { sessionUser: user });
        const page = await ctx.newPage();
        try {
          await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${OUT}/student-${name}-${ws}-${theme}.png`, fullPage: false });
          console.log(`OK  student/${name} ${ws} ${theme}`);
        } catch (e) { console.log(`ERR student/${name} ${ws} ${theme}: ${String(e).split('\n')[0]}`); }
      } finally { await ctx.close(); }
    }
  }
}
await browser.close();
console.log('DONE');
