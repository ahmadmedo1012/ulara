#!/usr/bin/env tsx
/**
 * exam-runner-end.ts — r387 lead: the exam runner scrolled to the END of the paper (viewport shot, fixed bar + dock visible). Derived from exam-runner-capture.ts: stateful exam runner frames (start card,
 * question view MCQ + SHORT with answers, timer, finish dialog, result), 390/1440,
 * light/dark. Same transport as exam-attempt-flow.e2e.ts.
 * Usage: ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r387/exam-runner-capture.ts --out /tmp/x-a
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { installMockApi, installStatefulApi, seedSession, statefulOk } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS, MY_EXAMS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1]! : d; };
const OUT = resolve(arg('--out', '/tmp/exam-shots'));
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const TEMPLATE_ID = MY_EXAMS[0]!.id;
const ATTEMPT_ID = 'att_e2e_flow';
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
      { method: 'POST', pattern: `**/api/v1/exams/templates/${TEMPLATE_ID}/start`, fulfill: async ({ route }) => {
        await statefulOk(route, { attemptId: ATTEMPT_ID, expiresAt: new Date(Date.now() + 14 * 60_000).toISOString(), durationMin: 15, title: 'اختبار قصير — الوحدة الثالثة',
          questions: [
            { id: 'q_mcq', type: 'MCQ', prompt: 'ما تعقيد البحث الثنائي؟', choices: ['O(n)', 'O(log n)', 'O(n²)'], points: 5 },
            { id: 'q_short', type: 'SHORT', prompt: 'اذكر مثالًا على خوارزمية جشعة.', choices: null, points: 5 }] });
      } },
      { method: 'POST', pattern: `**/api/v1/exams/attempts/${ATTEMPT_ID}/answer`, fulfill: async ({ route }) => { await statefulOk(route, { ok: true }); } },
      { method: 'POST', pattern: `**/api/v1/exams/attempts/${ATTEMPT_ID}/submit`, fulfill: async ({ route }) => {
        await statefulOk(route, { score: 5, maxScore: 10, status: 'SUBMITTED', needsManual: 1, passed: null }); } },
    ]);
    const shot = async (name: string) => { await page.waitForTimeout(500); await page.screenshot({ path: join(OUT, `exam-${name}-${width}-${theme}.png`), fullPage: true }); };
    await page.goto(`${BASE}/student/online-exams/${TEMPLATE_ID}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'بدء الاختبار' }).waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: 'بدء الاختبار' }).click();
    await page.getByRole('timer').waitFor({ timeout: 8000 });
    await page.getByRole('radio', { name: 'O(log n)' }).click({ force: true });
    const box = page.getByPlaceholder('اكتب إجابتك هنا…');
    await box.fill('خوارزمية اختيار الأنشطة'); await box.blur();
    await page.evaluate(() => { const c = document.querySelector('.content'); if (c) c.scrollTop = c.scrollHeight; window.scrollTo(0, document.body.scrollHeight); });
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(OUT, `end-${width}-${theme}.png`), fullPage: false });
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e?.message || e); process.exit(2); });
