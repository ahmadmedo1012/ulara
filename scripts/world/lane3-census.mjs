/**
 * lane3-census.mjs — capture the learning surfaces (docs/world/lane3/CENSUS.md).
 * Boots the real SPA against the Vite dev server with the hermetic mock
 * transport, seeds STUDENT + TEACHER sessions, and screenshots every
 * route family at 390 / 768 / 1440 in light and dark.
 * Run:  cd frontend && node ../scripts/world/lane3-census.mjs
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..'); // repo root
const OUT = resolve(ROOT, 'docs/world/lane3/census');
mkdirSync(OUT, { recursive: true });

const transportUrl = new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`);
const mod = await tsImport(transportUrl.href, import.meta.url);
const { installMockApi, seedSession } = mod;

const BASE = 'http://localhost:5173';

const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const TEACHER_USER = { id: 'usr_e2e_teacher', email: 'teacher@zu.edu.ly', firstName: 'ليلى', lastName: 'الفيتوري', role: 'TEACHER', avatarColor: '#8b5cf6', avatarInitials: 'لف', scopeFacultyId: null };

const ROUTES = {
  student: [
    ['/student/dashboard', 'dashboard'],
    ['/student/courses', 'courses'],
    ['/student/courses/offr_e2e_algorithms', 'course-detail'],
    ['/student/lectures/lec_e2e_greedy', 'lecture-player'],
    ['/student/schedule', 'schedule'],
    ['/student/calendar', 'calendar'],
    ['/student/results', 'results'],
    ['/student/library', 'library'],
    ['/student/online-exams', 'online-exams'],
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
  teacher: [
    ['/teacher/dashboard', 'dashboard'],
    ['/teacher/schedule', 'schedule'],
    ['/teacher/attendance', 'attendance'],
    ['/teacher/grades', 'grades'],
    ['/teacher/materials', 'materials'],
    ['/teacher/students', 'students'],
    ['/teacher/performance', 'performance'],
    ['/teacher/assignments', 'assignments'],
    ['/teacher/exams', 'exams'],
    ['/teacher/messages', 'messages'],
    ['/teacher/ai', 'ai'],
    ['/teacher/library', 'library'],
    ['/teacher/alerts', 'alerts'],
    ['/teacher/intelligence', 'intelligence'],
    ['/teacher/profile', 'profile'],
    ['/teacher/live', 'live'],
    ['/teacher/labs', 'labs'],
    ['/teacher/research', 'research'],
    ['/teacher/community', 'community'],
  ],
};

const VIEWPORTS = [[390, 'm'], [768, 't'], [1440, 'd']];
const THEMES = ['light', 'dark'];

const browser = await chromium.launch();

async function captureRole(role, routes) {
  for (const [path, name] of routes) {
    for (const [w, ws] of VIEWPORTS) {
      for (const theme of THEMES) {
        const ctx = await browser.newContext({
          viewport: { width: w, height: w === 390 ? 844 : w === 768 ? 1024 : 900 },
          locale: 'ar-LY',
          timezoneId: 'UTC',
          reducedMotion: 'reduce',
        });
        try {
          await ctx.addInitScript(() => {
            try {
              sessionStorage.setItem('ulara-intro-skip', '1');
              try {
                Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => 8 });
              } catch {}
            } catch {}
          });
          const user = role === 'student' ? STUDENT_USER : TEACHER_USER;
          await seedSession(ctx, user, { theme });
          await installMockApi(ctx, { sessionUser: user });
          const page = await ctx.newPage();
          const errors = [];
          page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
          try {
            await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
            await page.waitForTimeout(400);
            await page.screenshot({ path: `${OUT}/${role}-${name}-${ws}-${theme}.png`, fullPage: false });
            console.log(`OK  ${role}/${name} ${ws} ${theme}`);
          } catch (e) {
            console.log(`ERR ${role}/${name} ${ws} ${theme}: ${String(e).split('\n')[0]}`);
          }
          if (errors.length) console.log(`    console: ${errors[0].slice(0, 140)}`);
        } finally {
          await ctx.close();
        }
      }
    }
  }
}

const which = process.argv[2] ?? 'both';
if (which === 'both' || which === 'student') await captureRole('student', ROUTES.student);
if (which === 'both' || which === 'teacher') await captureRole('teacher', ROUTES.teacher);
await browser.close();
console.log('DONE');
