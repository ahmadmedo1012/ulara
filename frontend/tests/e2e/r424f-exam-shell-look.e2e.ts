/* r424-F4 VISUAL LOOK — the exam shell at 1440 + 390: timer ring,
 * question map (roving), autosave chip, sticky bar. Direct deep link
 * to the taker (the r424-F4 first pass proved the card click never
 * lands in the headless fixture — the deep link is the honest shot).
 * The start/answer routes are statefully owned here (the
 * exam-attempt-flow recipe). */
import { test, expect } from './fixtures/e2e';
import { MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk, type StatefulMockRoute } from './fixtures/mock-transport';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';
const TEMPLATE_ID = MY_EXAMS[0]!.id;
const ATTEMPT_ID = 'att_r424f_look';

test.use({ e2eRole: 'STUDENT' });

test('exam shell look — bar, map, answer', async ({ page }) => {
  const routes: StatefulMockRoute[] = [
    {
      method: 'POST',
      pattern: `**/api/v1/exams/templates/${TEMPLATE_ID}/start`,
      fulfill: async ({ route }) => {
        await statefulOk(route, {
          attemptId: ATTEMPT_ID,
          expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
          durationMin: 15,
          title: 'اختبار قصير — الوحدة الثالثة',
          questions: [
            { id: 'q1', type: 'MCQ', prompt: 'ما تعقيد البحث الثنائي؟', choices: ['O(n)', 'O(log n)', 'O(n²)'], points: 5 },
            { id: 'q2', type: 'SHORT', prompt: 'اذكر مثالًا على خوارزمية جشعة.', choices: null, points: 5 },
          ],
        });
      },
    },
    {
      method: 'POST',
      pattern: `**/api/v1/exams/attempts/${ATTEMPT_ID}/answer`,
      fulfill: async ({ route }) => {
        await statefulOk(route, { ok: true });
      },
    },
  ];
  await installStatefulApi(page, routes);

  await page.goto(`/student/online-exams/${TEMPLATE_ID}`);
  await expect(page.getByRole('button', { name: 'بدء الاختبار' })).toBeVisible();
  await page.getByRole('button', { name: 'بدء الاختبار' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/exam-1440.png` });
  const radio = page.getByRole('radio', { name: 'O(log n)' });
  await radio.click({ force: true });
  await expect(page.getByText('محفوظة')).toBeVisible({ timeout: 8000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/exam-1440-answered.png` });
  const bar = page.locator('.oex-bar').first();
  const box = await bar.boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/exam-bar-1440.png`,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height },
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/exam-390.png` });
});
