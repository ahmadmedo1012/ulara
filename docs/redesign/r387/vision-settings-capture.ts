#!/usr/bin/env tsx
/**
 * vision-settings-capture.ts — r387 lane H: /vision/ai-predictor (status badge, notify card, prev/next
 * links) and /settings with unread notifications + 2 push devices (mark-all button, unregister buttons),
 * 390/1440, light/dark.
 * Usage: ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r387/vision-settings-capture.ts --out /tmp/vs-a
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { installMockApi, installStatefulApi, seedSession, statefulOk } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1]! : d; };
const OUT = resolve(arg('--out', '/tmp/vs-shots'));
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) for (const theme of ['light', 'dark'] as const) {
    const ctx = await b.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const user = ROLE_USERS.STUDENT;
    await seedSession(ctx, user, { theme });
    await installMockApi(ctx, { sessionUser: user });
    const page = await ctx.newPage();
    await installStatefulApi(page, [
      { method: 'GET', pattern: '**/api/v1/me/push-devices', fulfill: async ({ route }) => {
        await statefulOk(route, [
          { id: 'd1', platform: 'ANDROID', appVersion: '1.4.2', lastSeenAt: '2026-12-01T10:00:00Z', createdAt: '2026-10-01T10:00:00Z' },
          { id: 'd2', platform: 'IOS', appVersion: '1.4.0', lastSeenAt: '2026-11-28T10:00:00Z', createdAt: '2026-10-05T10:00:00Z' }]);
      } },
      { method: 'GET', pattern: '**/api/v1/notifications?limit=1', fulfill: async ({ route }) => {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], meta: { unread: 3 } }) });
      } },
    ]);
    const shot = async (name: string) => { await page.waitForTimeout(800); await page.screenshot({ path: join(OUT, `vs-${name}-${width}-${theme}.png`), fullPage: true }); };
    await page.goto(`${BASE}/vision/ai-predictor`, { waitUntil: 'domcontentloaded' });
    await page.locator('.vision-hero').waitFor({ timeout: 15000 });
    await shot('1-vision-detail');
    await page.locator('.vision-notify').scrollIntoViewIfNeeded().catch(() => {});
    await shot('1b-vision-notify');
    await page.locator('a.btn.ghost.sm', { hasText: /./ }).last().scrollIntoViewIfNeeded().catch(() => {});
    await shot('1c-vision-prevnext');
    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
    await page.getByText('الأجهزة المسجّلة للإشعارات الفورية').first().waitFor({ timeout: 15000 }).catch(() => {});
    await shot('2-settings');
    await page.getByRole('button', { name: /إلغاء تسجيل جهاز/ }).first().scrollIntoViewIfNeeded().catch(() => {});
    await shot('2b-settings-devices');
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e?.message || e); process.exit(2); });
