#!/usr/bin/env tsx
/**
 * curriculum-capture.ts — r387 lane H: teacher offering detail, "إدارة المنهج" tab (authoring panel),
 * the lecture list, and the add-lecture modal, 390/1440, light/dark.
 * Usage: ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r387/curriculum-capture.ts --out /tmp/k-a
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS, OFFERING_ID } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1]! : d; };
const OUT = resolve(arg('--out', '/tmp/cur-shots'));
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) for (const theme of ['light', 'dark'] as const) {
    const ctx = await b.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const user = ROLE_USERS.TEACHER;
    await seedSession(ctx, user, { theme });
    await installMockApi(ctx, { sessionUser: user });
    const page = await ctx.newPage();
    const shot = async (name: string) => { await page.waitForTimeout(600); await page.screenshot({ path: join(OUT, `cur-${name}-${width}-${theme}.png`), fullPage: true }); };
    await page.goto(`${BASE}/teacher/intelligence/${OFFERING_ID}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'إدارة المنهج' }).waitFor({ timeout: 15000 });
    await page.getByRole('tab', { name: 'إدارة المنهج' }).click();
    await shot('1-panel');
    await page.getByRole('button', { name: /محاضرة جديدة/ }).first().click({ timeout: 5000 }).catch(() => {});
    await shot('2-modal');
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e?.message || e); process.exit(2); });
