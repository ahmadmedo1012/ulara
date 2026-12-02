#!/usr/bin/env tsx
/**
 * pdf-capture.ts — r387 lane H: the document viewer with a loaded 2-page PDF and the
 * annotations panel, 390/1440, light/dark. The PDF is passed with --pdf FILE.
 * Usage: ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r387/pdf-capture.ts --pdf /tmp/sample.pdf --out /tmp/p-a
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { installMockApi, installStatefulApi, seedSession, statefulOk } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1]! : d; };
const OUT = resolve(arg('--out', '/tmp/pdf-shots'));
const PDF = readFileSync(arg('--pdf', '/tmp/sample.pdf'));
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
    await installStatefulApi(page, [
      { method: 'GET', pattern: '**/api/v1/research/p1/annotations', fulfill: async ({ route }) => {
        await statefulOk(route, [
          { id: 'a1', paperId: 'p1', page: 1, comment: 'تعقيد البحث الثنائي مهم للامتحان', color: 'yellow', createdAt: '2026-11-20T10:00:00Z', author: { id: 'u1', firstName: 'سارة', lastName: 'علي', role: 'TEACHER' } },
          { id: 'a2', paperId: 'p1', page: 2, comment: 'راجع هذه الصفحة', color: null, createdAt: '2026-11-21T10:00:00Z', author: { id: 'u1', firstName: 'سارة', lastName: 'علي', role: 'TEACHER' } }]);
      } },
    ]);
    await page.route('**/files/**', (r) => r.fulfill({ status: 200, contentType: 'application/pdf', body: PDF }));
    await page.goto(`${BASE}/document/sample.pdf?paper=p1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(OUT, `pdf-1-viewer-${width}-${theme}.png`), fullPage: false });
    await page.getByRole('button', { name: 'بحث في المستند' }).click();
    await page.getByLabel('البحث في المستند').fill('Binary');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: join(OUT, `pdf-2-search-${width}-${theme}.png`), fullPage: false });
    if (width < 500) { await page.getByRole('button', { name: 'إغلاق البحث' }).click().catch(() => {}); await page.evaluate(() => (document.querySelector('.doc-notes-fab') as HTMLElement | null)?.click()); await page.waitForTimeout(800); }
    await page.screenshot({ path: join(OUT, `pdf-3-notes-${width}-${theme}.png`), fullPage: width >= 500 });
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e?.message || e); process.exit(2); });
