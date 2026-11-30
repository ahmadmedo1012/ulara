/**
 * exam-attempt-flow.e2e.ts — the student's real exam attempt (r380).
 *
 * Start → countdown timer (role=timer) → each answer autosaves on the
 * wire (POST /exams/attempts/:id/answer, one call per answer, the exact
 * body shape) → finish → confirm dialog counts the unanswered question
 * → POST /exams/attempts/:id/submit. Stateful hermetic transport: the
 * start/answer/submit routes are owned here; every other call rides the
 * shared fixtures.
 */
import { test, expect } from './fixtures/e2e';
import { MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk, type StatefulMockRoute } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT' });

const TEMPLATE_ID = MY_EXAMS[0]!.id;
const ATTEMPT_ID = 'att_e2e_flow';

test.describe('رحلة محاولة الاختبار', () => {
  test('بدء ← مؤقّت ← حفظ تلقائي لكل إجابة ← تسليم نهائي', async ({ page }) => {
    const answers: Array<Record<string, unknown>> = [];
    let submitted = 0;
    const routes: StatefulMockRoute[] = [
      {
        method: 'POST',
        pattern: `**/api/v1/exams/templates/${TEMPLATE_ID}/start`,
        fulfill: async ({ route }) => {
          await statefulOk(route, {
            attemptId: ATTEMPT_ID,
            expiresAt: new Date(Date.now() + 14 * 60_000).toISOString(),
            durationMin: 15,
            title: 'اختبار قصير — الوحدة الثالثة',
            questions: [
              { id: 'q_mcq', type: 'MCQ', prompt: 'ما تعقيد البحث الثنائي؟', choices: ['O(n)', 'O(log n)', 'O(n²)'], points: 5 },
              { id: 'q_short', type: 'SHORT', prompt: 'اذكر مثالًا على خوارزمية جشعة.', choices: null, points: 5 },
            ],
          });
        },
      },
      {
        method: 'POST',
        pattern: `**/api/v1/exams/attempts/${ATTEMPT_ID}/answer`,
        fulfill: async ({ route }) => {
          answers.push(route.request().postDataJSON() as Record<string, unknown>);
          await statefulOk(route, { ok: true });
        },
      },
      {
        method: 'POST',
        pattern: `**/api/v1/exams/attempts/${ATTEMPT_ID}/submit`,
        fulfill: async ({ route }) => {
          submitted += 1;
          await statefulOk(route, { score: 5, maxScore: 10, status: 'SUBMITTED', needsManual: 1, passed: null });
        },
      },
    ];
    await installStatefulApi(page, routes);

    await page.goto(`/student/online-exams/${TEMPLATE_ID}`);
    await page.getByRole('button', { name: 'بدء الاختبار' }).click();

    /* the countdown is a real timer, named for assistive tech */
    const timer = page.getByRole('timer');
    await expect(timer).toBeVisible();
    await expect(timer).toHaveAttribute('aria-label', /الوقت المتبقي/);

    /* answer 1 — MCQ: the choice index lands on the wire */
    await page.getByRole('radio', { name: 'O(log n)' }).click({ force: true });
    await expect.poll(() => answers.length, { timeout: 8000 }).toBeGreaterThanOrEqual(1);
    expect(answers[0]).toMatchObject({ questionId: 'q_mcq', choiceIndex: 1 });

    /* answer 2 — SHORT: typed text autosaves with the question id */
    const box = page.getByPlaceholder('اكتب إجابتك هنا…');
    await box.fill('خوارزمية اختيار الأنشطة');
    await box.blur(); // text autosaves on blur
    await expect.poll(() => answers.some((a) => a.questionId === 'q_short' && a.answerText === 'خوارزمية اختيار الأنشطة'), { timeout: 8000 }).toBe(true);

    /* finish: confirm dialog → exactly one submit */
    await page.getByRole('button', { name: 'تسليم الاختبار' }).click();
    await page.getByRole('button', { name: 'تسليم نهائي' }).click();
    await expect.poll(() => submitted, { timeout: 8000 }).toBe(1);
  });

  test('التسليم مع سؤال بلا إجابة: الحوار يعدّه ويُتيح المراجعة بلا نداء تسليم', async ({ page }) => {
    let submitted = 0;
    await installStatefulApi(page, [
      {
        method: 'POST',
        pattern: `**/api/v1/exams/templates/${TEMPLATE_ID}/start`,
        fulfill: async ({ route }) => {
          await statefulOk(route, {
            attemptId: ATTEMPT_ID,
            expiresAt: new Date(Date.now() + 14 * 60_000).toISOString(),
            durationMin: 15,
            title: 'اختبار قصير — الوحدة الثالثة',
            questions: [{ id: 'q_mcq', type: 'MCQ', prompt: 'سؤال واحد', choices: ['أ', 'ب'], points: 5 }],
          });
        },
      },
      {
        method: 'POST',
        pattern: `**/api/v1/exams/attempts/${ATTEMPT_ID}/submit`,
        fulfill: async ({ route }) => {
          submitted += 1;
          await statefulOk(route, { score: 0, maxScore: 5, status: 'GRADED', needsManual: 0, passed: false });
        },
      },
    ]);
    await page.goto(`/student/online-exams/${TEMPLATE_ID}`);
    await page.getByRole('button', { name: 'بدء الاختبار' }).click();
    await page.getByRole('button', { name: 'تسليم الاختبار' }).click();
    await expect(page.getByText(/سؤال واحد بدون إجابة/).last()).toBeVisible();
    await page.getByRole('button', { name: 'مراجعة إجاباتي' }).click();
    expect(submitted).toBe(0);
  });
});
