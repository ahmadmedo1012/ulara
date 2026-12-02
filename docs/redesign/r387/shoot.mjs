#!/usr/bin/env node
/** shoot.mjs — r387 lane H: viewport+full-page captures per route x width x theme (clean fixtures).
 *  npx tsx docs/redesign/r387/shoot.mjs --out /tmp/shots-before [--widths 390,1440] */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = resolve(arg('--out', '/tmp/shots')); const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const WIDTHS = arg('--widths', '390,1440').split(',').map(Number);
const ROUTES = [['/', 'PUBLIC', 'landing'], ['/student/courses', 'STUDENT', 'student-courses'], ['/teacher/dashboard', 'TEACHER', 'teacher'], ['/admin/dashboard', 'ADMIN', 'admin'], ['/quality/dashboard', 'QUALITY', 'quality'], ['/owner/dashboard', 'OWNER', 'owner'], ['/institution', 'ADMIN', 'institution']];
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const ONLY = arg('--only', ''); for (const [route, role, name] of ROUTES.filter((r) => !ONLY || r[2] === ONLY)) for (const w of WIDTHS) for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  const u = role === 'PUBLIC' ? null : ROLE_USERS[role];
  await seedSession(ctx, u, { theme, selectedInstitution: role === 'ADMIN' });
  await installMockApi(ctx, { sessionUser: u, selectedInstitution: role === 'ADMIN' });
  try { await p.goto(BASE + route, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
    await p.screenshot({ path: join(OUT, `${name}-${w}-${theme}.png`), fullPage: process.argv.includes('--full') }); } catch (e) { console.error(name, w, theme, e.message); }
  await ctx.close();
}
await b.close();
