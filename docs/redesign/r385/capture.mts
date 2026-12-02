#!/usr/bin/env tsx
/**
 * capture.mts — r385 viewport crops for lane triage (first screen = the density unit).
 *
 * A density verdict needs eyes on the cell the detector flagged. This captures the
 * FIRST SCREEN (not fullPage: the crowding lens counts one screen) for a route list
 * at given widths/themes, with the same fixtures the sweep uses.
 *
 * Usage: npx tsx docs/redesign/r385/capture.mts --routes /teacher/dashboard --role TEACHER \
 *          --widths 390,1440 --themes light --out /tmp/r385-crops
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const ROLE_MAP: Record<string, keyof typeof ROLE_USERS> = { STUDENT: 'STUDENT', TEACHER: 'TEACHER', ADMIN: 'ADMIN', QUALITY: 'QUALITY', OWNER: 'OWNER' };

async function main() {
  const argv = process.argv.slice(2);
  const arg = (name: string, fallback: string) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : fallback; };
  const routes = arg('routes', '/').split(',');
  const role = arg('role', 'PUBLIC').toUpperCase();
  const widths = arg('widths', '390,1440').split(',').map(Number);
  const themes = arg('themes', 'light').split(',') as Array<'light' | 'dark'>;
  const out = arg('out', '/tmp/r385-crops');
  const fullPage = argv.includes('--full');
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const written: string[] = [];
  for (const route of routes) {
    for (const width of widths) {
      for (const theme of themes) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
        const key = ROLE_MAP[role] || null;
        const user = key ? ROLE_USERS[key] : null;
        await seedSession(ctx, user, { theme, selectedInstitution: role === 'ADMIN' });
        await installMockApi(ctx, { sessionUser: user, selectedInstitution: role === 'ADMIN' });
        await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1200);
        const slug = (route === '/' ? 'root' : route.replace(/\//g, '_').replace(/^_/, ''));
        const path = join(out, `${slug}${role === 'PUBLIC' ? '' : '-' + role.toLowerCase()}@${width}-${theme}${fullPage ? '-full' : ''}.png`);
        await page.screenshot({ path, fullPage });
        written.push(path);
        await ctx.close();
      }
    }
  }
  await browser.close();
  console.log(`[CAPTURE] ${written.length} image(s) → ${out}`);
  console.log(written.join('\n'));
}

main().catch((e) => { console.error('[CAPTURE] ' + (e?.message || e)); process.exit(2); });
