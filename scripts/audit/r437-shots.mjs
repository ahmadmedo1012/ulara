#!/usr/bin/env node
/**
 * r437-shots — the visual-perfection round's capture matrix (a tool, not a ledger).
 *
 * Captures full-page + viewport screenshots for a surface × viewport ×
 * theme × reduced-motion matrix on the dev server, using the same hermetic
 * mock transport the e2e suite rides. Output: .work/r437-shots/<name>.png
 *
 * Usage: npx tsx scripts/audit/r437-shots.mjs [--only <filter>]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);
const { STUDENT_USER, TEACHER_USER, ADMIN_USER, QUALITY_USER, OWNER_USER } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts')
);

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:5173').replace(/\/+$/, '');
const OUT = resolve(REPO, arg('out', '.work/r437-shots'));
mkdirSync(OUT, { recursive: true });

const USERS = { STUDENT: STUDENT_USER, TEACHER: TEACHER_USER, ADMIN: ADMIN_USER, QUALITY: QUALITY_USER, OWNER: OWNER_USER };

/* surface × role — the pixel belt's 12 + the extras this round owns */
const SURFACES = [
  { name: 'landing', url: '/', role: 'guest' },
  { name: 'login', url: '/login', role: 'guest' },
  { name: 'auth', url: '/auth', role: 'guest' },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT' },
  { name: 'student-courses', url: '/student/courses', role: 'STUDENT' },
  { name: 'student-library', url: '/student/library', role: 'STUDENT' },
  { name: 'student-exams', url: '/student/online-exams', role: 'STUDENT' },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER' },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN' },
  { name: 'quality-dashboard', url: '/quality/dashboard', role: 'QUALITY' },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER' },
  { name: 'owner-users', url: '/owner/users', role: 'OWNER' },
  { name: 'owner-activity', url: '/owner/activity', role: 'OWNER' },
  { name: 'settings', url: '/settings', role: 'STUDENT' },
];

const VIEWPORTS = [
  { tag: '390', width: 390, height: 844, mobile: true },
  { tag: '768', width: 768, height: 1024, mobile: false },
  { tag: '1440', width: 1440, height: 900, mobile: false },
];

const only = arg('only', '');
const filter = (n) => !only || n.includes(only);

const browser = await chromium.launch();

for (const s of SURFACES) {
  if (!filter(s.name)) continue;
  for (const v of VIEWPORTS) {
    for (const theme of ['light', 'dark']) {
      const name = `${s.name}-${v.tag}-${theme}`;
      const context = await browser.newContext({
        viewport: { width: v.width, height: v.height },
        locale: 'ar-LY',
        colorScheme: theme === 'dark' ? 'dark' : 'light',
        reducedMotion: 'reduce',
        hasTouch: v.mobile,
        isMobile: v.mobile,
        deviceScaleFactor: v.mobile ? 2 : 1,
      });
      const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
      await installMockApi(context, { sessionUser });
      await seedSession(context, sessionUser, { theme });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
      try {
        await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1800);
        await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: v.tag !== '390' });
        // mobile gets a full-page too, plus an in-fold shot
        if (v.tag === '390') await page.screenshot({ path: resolve(OUT, `${name}-fold.png`) });
        const de = await page.evaluate(() => {
          const d = document.documentElement;
          return { sw: d.scrollWidth, cw: d.clientWidth };
        });
        if (de.sw > de.cw + 1) errors.push(`H-OVERFLOW ${de.sw}>${de.cw}`);
        if (errors.length) writeFileSync(resolve(OUT, `${name}.err.txt`), errors.join('\n'));
        console.log(`${name} ok${errors.length ? ' ⚠ ' + errors.join(' | ') : ''}`);
      } catch (e) {
        console.log(`${name} FAIL ${String(e).slice(0, 120)}`);
      }
      await context.close();
    }
  }
}
await browser.close();
console.log('done →', OUT);
