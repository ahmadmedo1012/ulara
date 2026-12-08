/** lane3-review-capture — capture the lane-3 key surfaces for the
 *  fresh-eyes review rounds. Screenshots to /tmp/shots (NOT in repo). */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = '/home/z/my-project/ulara';
const OUT = '/tmp/shots';
mkdirSync(OUT, { recursive: true });

const mod = await tsImport(new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;

const BASE = 'http://localhost:3000';
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const TEACHER_USER = { id: 'usr_e2e_teacher', email: 'teacher@zu.edu.ly', firstName: 'ليلى', lastName: 'الفيتوري', role: 'TEACHER', avatarColor: '#8b5cf6', avatarInitials: 'لف', scopeFacultyId: null };

const SURFACES = [
  // student core
  ['/student/dashboard', 'student-dashboard', STUDENT_USER],
  ['/student/courses', 'student-courses', STUDENT_USER],
  ['/student/courses/offr_e2e_algorithms', 'student-course-detail', STUDENT_USER],
  ['/student/lectures/lec_e2e_greedy', 'student-lecture-player', STUDENT_USER],
  ['/student/schedule', 'student-schedule', STUDENT_USER],
  ['/student/results', 'student-results', STUDENT_USER],
  ['/student/library', 'student-library', STUDENT_USER],
  ['/student/online-exams', 'student-exams', STUDENT_USER],
  ['/student/online-exams/exm_e2e_quiz3', 'exam-runner', STUDENT_USER],
  ['/student/messages', 'student-messages', STUDENT_USER],
  ['/student/alerts', 'student-alerts', STUDENT_USER],
  ['/student/profile', 'student-profile', STUDENT_USER],
  ['/student/calendar', 'student-calendar', STUDENT_USER],
  ['/student/gamification', 'student-gamification', STUDENT_USER],
  ['/community', 'community', STUDENT_USER],
  ['/competitions', 'competitions', STUDENT_USER],
  ['/achievements', 'achievements', STUDENT_USER],
  ['/document', 'document-viewer', STUDENT_USER],
  // teacher core
  ['/teacher/dashboard', 'teacher-dashboard', TEACHER_USER],
  ['/teacher/assignments', 'teacher-assignments', TEACHER_USER],
  ['/teacher/grades', 'teacher-grades', TEACHER_USER],
  ['/teacher/exams', 'teacher-exams', TEACHER_USER],
  ['/teacher/students', 'teacher-students', TEACHER_USER],
  ['/teacher/attendance', 'teacher-attendance', TEACHER_USER],
  ['/teacher/materials', 'teacher-materials', TEACHER_USER],
  ['/teacher/messages', 'teacher-messages', TEACHER_USER],
  ['/teacher/schedule', 'teacher-schedule', TEACHER_USER],
  ['/teacher/profile', 'teacher-profile', TEACHER_USER],
];

const VIEWPORTS = process.env.ONLY_390_1440
  ? [[390, 'm'], [1440, 'd']]
  : [[390, 'm'], [768, 't'], [1440, 'd']];
const THEMES = (process.env.THEMES || 'light,dark').split(',');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

const browser = await chromium.launch();
let n = 0;
for (const [path, name, user] of SURFACES) {
  if (ONLY && !ONLY.includes(name)) continue;
  for (const [w, ws] of VIEWPORTS) {
    for (const theme of THEMES) {
      const ctx = await browser.newContext({
        viewport: { width: w, height: w === 390 ? 844 : w === 768 ? 1024 : 900 },
        locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce',
      });
      try {
        await ctx.addInitScript(() => {
          try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
          try { Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => 8 }); } catch {}
        });
        await seedSession(ctx, user, { theme });
        await installMockApi(ctx, { sessionUser: user });
        const page = await ctx.newPage();
        try {
          await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
          await page.waitForTimeout(500);
          await page.screenshot({ path: `${OUT}/${name}-${ws}-${theme}.png`, fullPage: false });
          // also a full-page shot for tall pages (light only, desktop) for defect spotting
          if (theme === 'light' && w === 1440) {
            await page.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true });
          }
          n++;
        } catch (e) { console.log(`ERR ${name} ${ws} ${theme}: ${String(e).split('\n')[0]}`); }
      } finally { await ctx.close(); }
    }
  }
}
await browser.close();
console.log(`DONE ${n} captures → ${OUT}`);
