import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { FIXED_NOW_ISO, MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

const templateId = MY_EXAMS[0]!.id;
const attemptId = 'att_submit_save_status';
const answerText = 'خوارزمية اختيار الأنشطة';
const deadlineMs = Date.parse(FIXED_NOW_ISO) + 15 * 60_000;
const savedNotice = 'حُفظت كل الإجابات';
const failureNotice = 'تعذَّر الحفظ: 1';
const pendingNotice = 'جارٍ الحفظ: 1';
const draftNotice = 'مسودّات غير محفوظة: 1';

async function setup(page: Page, save: (n: number) => number | Promise<number>) {
  const answers: string[] = [];
  let submitted = 0;
  await installStatefulApi(page, [
    {
      method: 'POST', pattern: `**/api/v1/exams/templates/${templateId}/start`,
      fulfill: ({ route }) => statefulOk(route, {
        attemptId, title: 'اختبار تجريبي محلي', durationMin: 15, expiresAt: new Date(deadlineMs).toISOString(),
        questions: [{ id: 'q1', type: 'SHORT', prompt: 'اذكر مثالًا على خوارزمية جشعة.', choices: null, points: 5 }],
      }),
    },
    {
      method: 'POST', pattern: `**/api/v1/exams/attempts/${attemptId}/answer`,
      fulfill: async ({ route }) => {
        answers.push((route.request().postDataJSON() as { answerText: string }).answerText);
        const status = await save(answers.length);
        if (status !== 200) {
          await route.fulfill({ status, json: { error: { code: 'INTERNAL_ERROR', message: 'Local simulated save failure' } } });
        } else {
          await statefulOk(route, { ok: true });
        }
      },
    },
    {
      method: 'POST', pattern: `**/api/v1/exams/attempts/${attemptId}/submit`,
      fulfill: async ({ route }) => {
        submitted++;
        await statefulOk(route, { score: 0, maxScore: 5, status: 'SUBMITTED', needsManual: 1, passed: null });
      },
    },
  ]);
  await page.goto(`/student/online-exams/${templateId}`);
  await page.getByRole('button', { name: 'بدء الاختبار', exact: true }).click();
  const box = page.getByPlaceholder('اكتب إجابتك هنا…');
  const status = page.locator('.oex-submit-status');
  const submit = page.getByRole('button', { name: 'تسليم الاختبار', exact: true });
  const dialog = page.getByRole('dialog', { name: 'تسليم الاختبار', exact: true });
  const confirm = dialog.getByRole('button', { name: 'تسليم نهائي', exact: true });
  const review = dialog.getByRole('button', { name: 'مراجعة إجاباتي', exact: true });
  return { box, status, submit, dialog, confirm, review, answers, submitted: () => submitted };
}

async function capture(page: Page, name: string) {
  const out = process.env.ULARA_EXAM_SAVE_SHOTS;
  if (!out) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${out}/${name}.png`, animations: 'disabled' });
}

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`save acknowledgement in ${themeSeed}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed, reducedMotion: 'reduce' });

    test('failure stays visible in the confirmation; review and save again retains the answer', async ({ page }) => {
      await page.setViewportSize(themeSeed === 'dark' ? { width: 320, height: 760 } : { width: 1440, height: 900 });
      const f = await setup(page, n => n === 1 ? 500 : 200);
      await f.box.fill(answerText);
      await expect(f.status).toContainText(draftNotice);
      await f.box.blur();
      await expect(f.status).toContainText(failureNotice);
      await capture(page, `candidate-${themeSeed}-failed`);
      await f.submit.click();
      await expect(f.dialog).toContainText(failureNotice);
      await expect(f.dialog).toContainText('قد لا تُحتسب آخر التغييرات');
      await expect(f.dialog).not.toContainText('فقد تُصحَّح الإجابة السابقة');
      await expect(f.confirm).toBeEnabled();
      await capture(page, `candidate-${themeSeed}-failed-confirm`);
      await f.review.click();
      await expect(f.dialog).toHaveCount(0);
      expect(f.submitted()).toBe(0);
      await expect(f.box).toHaveValue(answerText);
      await f.box.focus();
      await f.box.blur();
      await expect(f.status).toHaveText(savedNotice);
      expect(f.answers).toEqual([answerText, answerText]);
      await f.submit.click();
      await expect(f.dialog).not.toContainText('لم يتأكّد حفظ بعض الإجابات');
      await capture(page, `candidate-${themeSeed}-saved-confirm`);
      await f.confirm.click();
      await expect.poll(f.submitted).toBe(1);
    });
  });
}

test.describe('pending and deadline behavior', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

  test('held save is pending, and its acknowledgement cannot mark a newer local edit as saved', async ({ page }) => {
    let release!: (status: number) => void;
    const held = new Promise<number>(resolve => { release = resolve; });
    const f = await setup(page, n => n === 1 ? held : 200);
    try {
      await f.box.fill(answerText);
      await f.box.blur();
      await expect.poll(() => f.answers).toEqual([answerText]);
      await expect(f.status).toContainText(pendingNotice);
      await expect(f.status).not.toContainText(savedNotice);
      await f.submit.click();
      await expect(f.dialog).toContainText(pendingNotice);
      await expect(f.confirm).toBeEnabled();
      await capture(page, 'candidate-dark-pending-confirm');
      await f.review.click();
      await f.box.fill(`${answerText} مع تعديل`);
      await expect(f.status).toContainText(draftNotice);
      release(200);
      await expect(f.status).toContainText(draftNotice);
      await expect(page.getByText('محفوظة', { exact: true })).toHaveCount(0);
      await f.box.blur();
      await expect(f.status).toHaveText(savedNotice);
      expect(f.answers).toEqual([answerText, `${answerText} مع تعديل`]);
    } finally {
      release(200);
    }
  });

  test('a failed save does not block automatic submission at the original deadline', async ({ page }) => {
    const f = await setup(page, () => 500);
    await f.box.fill(answerText);
    await f.box.blur();
    await expect(f.status).toContainText(failureNotice);
    await f.submit.click();
    await expect(f.dialog).toContainText(failureNotice);
    expect(f.submitted()).toBe(0);
    await page.clock.setFixedTime(new Date(deadlineMs + 1000));
    await expect.poll(f.submitted).toBe(1);
    await expect(page.getByText('تم تسليم اختبارك', { exact: true })).toBeVisible();
    await expect(f.dialog).toHaveCount(0);
    expect(f.submitted()).toBe(1);
  });
});
