#!/usr/bin/env tsx
/**
 * docs/appearance/delta/capture.mts — the visible-delta contract instrument.
 * Captures viewport screenshots for the delta route set × {390,768,1440} ×
 * {light,dark}, hermetic fixtures for logged-in routes (NO backend).
 * Usage:
 *   npx vite preview --port 4173 --strictPort &
 *   ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/appearance/delta/capture.mts --label before
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const argv = process.argv.slice(2);
const label = (argv.includes('--label') ? argv[argv.indexOf('--label') + 1] : 'run') as string;
const OUT = join(HERE, `shots-${label}`);
const WIDTHS = [390, 768, 1440];
const THEMES = ['light', 'dark'] as const;

/* the delta route set: 5 key routes + one per role family + edge pages.
 * Each entry: route, role (PUBLIC = no session), traffic rank. */
const ROUTES: { path: string; role: string }[] = [
  { path: '/', role: 'PUBLIC' },
  { path: '/colleges', role: 'PUBLIC' },
  { path: '/auth', role: 'PUBLIC' },
  { path: '/404', role: 'PUBLIC' },
  { path: '/help', role: 'PUBLIC' },
  { path: '/student/dashboard', role: 'STUDENT' },
  { path: '/student/courses', role: 'STUDENT' },
  { path: '/teacher/dashboard', role: 'TEACHER' },
  { path: '/admin/dashboard', role: 'ADMIN' },
  { path: '/owner/dashboard', role: 'ADMIN' },
  { path: '/quality/dashboard', role: 'TEACHER' },
];

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
mkdirSync(OUT, { recursive: true });
let n = 0;
for (const width of WIDTHS) {
  for (const theme of THEMES) {
    for (const r of ROUTES) {
      const user = r.role === 'PUBLIC' ? null : ROLE_USERS[r.role as keyof typeof ROLE_USERS] ?? null;
      const ctx = await browser.newContext({ viewport: { width, height: width >= 768 ? 900 : 844 }, locale: 'ar-LY', timezoneId: 'UTC', colorScheme: theme, reducedMotion: 'no-preference', extraHTTPHeaders: { 'Accept-Language': 'ar' } });
      await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch { /* */ } });
      await seedSession(ctx, user, { theme, selectedInstitution: r.role === 'ADMIN' });
      await installMockApi(ctx, { sessionUser: user, selectedInstitution: r.role === 'ADMIN', routes: standardRoutes() });
      const page = await ctx.newPage();
      try {
        await page.goto(BASE + r.path, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(900);
        await page.screenshot({ path: join(OUT, `${r.path.replace(/\//g, '_') || 'root'}-${width}-${theme}.png`) });
        n++;
      } catch (e) {
        console.log(`[capture] SKIP ${r.path}@${width}:${theme} ${String(e).slice(0, 60)}`);
      }
      await ctx.close();
    }
  }
}
await browser.close();
console.log(`[capture] ${label}: ${n} shots → ${OUT}`);
