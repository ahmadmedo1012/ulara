#!/usr/bin/env tsx
/**
 * auth-flow-capture.ts — r387 lane H: register step 2 for STUDENT and TEACHER (clean and
 * after an empty submit = validation summary) plus the login error state, 390/1440, light/dark.
 * Usage: ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r387/auth-flow-capture.ts --out /tmp/af-a
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { installMockApi } from '../../../frontend/tests/e2e/fixtures/mock-transport';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1]! : d; };
const OUT = resolve(arg('--out', '/tmp/auth-flow-shots'));
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) for (const theme of ['light', 'dark'] as const) {
    const ctx = await b.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    await ctx.addInitScript((t) => { try { sessionStorage.setItem('ulara-intro-skip', '1'); localStorage.setItem('ulara-theme', t); } catch {} }, theme);
    await installMockApi(ctx, {});
    const page = await ctx.newPage();
    const shot = async (name: string) => { await page.waitForTimeout(600); await page.screenshot({ path: join(OUT, `af-${name}-${width}-${theme}.png`), fullPage: true }); };
    for (const [key, title] of [['student', 'طالب'], ['teacher', 'عضو هيئة تدريس']] as const) {
      await page.goto(`${BASE}/auth/register`, { waitUntil: 'domcontentloaded' });
      await page.locator('.role-card', { hasText: title }).first().click({ timeout: 15000 });
      await shot(`reg-${key}-1-form`);
      await page.locator('button[type=submit]').first().click({ timeout: 5000 }).catch(() => {});
      await shot(`reg-${key}-2-errors`);
    }
    await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
    await page.locator('input[autocomplete=username]').first().fill('nobody@example.com');
    await page.locator('input[autocomplete=current-password]').first().fill('wrong-password-1');
    await page.locator('button.auth-submit').first().click();
    await page.waitForTimeout(1200);
    await shot('login-error');
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e?.message || e); process.exit(2); });
