import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { FIXED_NOW_ISO, MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

const templateId = MY_EXAMS[0]!.id;
const attemptId = 'att_blank_ack';
const expiresAt = new Date(Date.parse(FIXED_NOW_ISO) + 15 * 60_000).toISOString();
const prior = 'إجابة محفوظة من المحاولة السابقة';
const otherAnswer = 'إجابة السؤال الثاني';
const missingOne = 'سؤال واحد بدون إجابة';
const unconfirmed = 'لم يتأكّد حفظ بعض الإجابات';
const priorGradingRisk = 'إذا مسحت إجابة ولم يُحفظ التغيير، فقد تُصحَّح الإجابة السابقة.';

type Payload = { questionId: string; answerText: string };

function holdSave() {
  let release!: (status: number) => void;
  const wait = new Promise<number>(resolve => { release = resolve; });
  return { wait, release };
}

async function openAttempt(page: Page, resumed: boolean, decide: (payload: Payload) => number | Promise<number>) {
  const posted: Payload[] = [];
  const server = new Map(resumed ? [['q1', prior]] : []);
  let submitCount = 0;
  await installStatefulApi(page, [
    {
      method: 'POST', pattern: `**/api/v1/exams/templates/${templateId}/start`,
      fulfill: ({ route }) => statefulOk(route, {
        attemptId, expiresAt, title: 'اختبار تجريبي محلي', durationMin: 15,
        questions: (resumed ? ['q1', 'q2'] : ['q1']).map(id => ({ id, type: 'SHORT', prompt: 'اكتب مثالًا', choices: null, points: 5 })),
        ...(resumed ? { resumed: true, attempt: { id: attemptId, status: 'IN_PROGRESS', expiresAt, answers: [{ questionId: 'q1', value: prior }] } } : {}),
      }),
    },
    {
      method: 'POST', pattern: `**/api/v1/exams/attempts/${attemptId}/answer`,
      fulfill: async ({ route }) => {
        const payload = route.request().postDataJSON() as Payload;
        posted.push(payload);
        const status = await decide(payload);
        if (status === 200) {
          server.set(payload.questionId, payload.answerText);
          await statefulOk(route, { ok: true });
        } else {
          await route.fulfill({ status, json: { error: { code: 'INTERNAL_ERROR', message: 'Local simulated save failure' } } });
        }
      },
    },
    {
      method: 'POST', pattern: `**/api/v1/exams/attempts/${attemptId}/submit`,
      fulfill: async ({ route }) => {
        submitCount++;
        await statefulOk(route, { score: 0, maxScore: 10, status: 'SUBMITTED', needsManual: 1, passed: null });
      },
    },
  ]);
  await page.goto(`/student/online-exams/${templateId}`);
  await page.getByRole('button', { name: 'بدء الاختبار', exact: true }).click();
  const q1 = page.locator('#exam-q-q1');
  const q2 = page.locator('#exam-q-q2');
  const dialog = page.getByRole('dialog', { name: 'تسليم الاختبار', exact: true });
  return {
    q1, q2, dialog, posted, server, submitted: () => submitCount,
    index: page.locator('.oex-submit-index'), status: page.locator('.oex-submit-status'),
    submit: page.getByRole('button', { name: 'تسليم الاختبار', exact: true }),
    confirm: dialog.getByRole('button', { name: 'تسليم نهائي', exact: true }),
    review: dialog.getByRole('button', { name: 'مراجعة إجاباتي', exact: true }),
  };
}

async function screenshot(page: Page, id: string) {
  const out = process.env.ULARA_EXAM_BLANK_ACK_SHOTS;
  if (out) await page.screenshot({ path: `${out}/${id}.png`, animations: 'disabled' });
}

test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('an untouched text field gets a chip only after blank acknowledgement and remains unanswered', async ({ page }) => {
  const f = await openAttempt(page, false, () => 200);
  const field = f.q1.locator('textarea');
  const chip = f.q1.locator('.sg-flag');
  await expect(field).toHaveValue('');
  await expect(chip).toHaveCount(0);
  await field.focus();
  await field.blur();
  await expect(chip).toHaveAttribute('data-tone', 'positive');
  expect(f.posted).toEqual([{ questionId: 'q1', answerText: '' }]);
  await expect(f.index).toHaveText('[00/01]');
  await expect(f.status).toContainText(missingOne);
  await expect(page.getByRole('button', { name: /السؤال 1 من 1.*بدون إجابة/u })).toBeVisible();
  await f.submit.click();
  await expect(f.dialog).toContainText(missingOne);
  await expect(f.dialog).not.toContainText(unconfirmed);
  await expect(f.dialog).not.toContainText(priorGradingRisk);
  await expect(f.confirm).toBeEnabled();
  await f.review.click();
  expect(f.submitted()).toBe(0);
});

test('restored-to-blank pending and failure are honest alongside a separate save; blank retry acks without adding to saved total', async ({ page }) => {
  const clearing = holdSave();
  const other = holdSave();
  let blankPosts = 0;
  const f = await openAttempt(page, true, ({ questionId }) => {
    if (questionId === 'q2') return other.wait;
    return ++blankPosts === 1 ? clearing.wait : 200;
  });
  const field = f.q1.locator('textarea');
  const secondField = f.q2.locator('textarea');
  const firstChip = f.q1.locator('.sg-flag');
  const secondChip = f.q2.locator('.sg-flag');
  try {
    await expect(field).toHaveValue(prior);
    await expect(firstChip).toHaveAttribute('data-tone', 'positive');
    await expect(f.index).toHaveText('[01/02]');
    await field.fill('');
    await expect(f.status).toContainText('مسودّات غير محفوظة: 1');
    await expect(firstChip).toHaveCount(0);
    await field.blur();
    await expect.poll(() => f.posted).toEqual([{ questionId: 'q1', answerText: '' }]);
    await expect(firstChip).toContainText('جارٍ الحفظ');
    await expect(f.index).toHaveText('[00/02]');
    expect(f.server.get('q1')).toBe(prior);

    await secondField.fill(otherAnswer);
    await secondField.blur();
    await expect.poll(() => f.posted.length).toBe(2);
    await f.submit.click();
    await expect(f.dialog).toContainText('جارٍ الحفظ: 2');
    await expect(f.dialog).toContainText(missingOne);
    await expect(f.dialog).not.toContainText(priorGradingRisk);
    clearing.release(500);
    await expect(f.dialog).toContainText('تعذَّر الحفظ: 1');
    await expect(f.dialog).toContainText('قد لا تُحتسب آخر التغييرات.');
    await expect(f.dialog).toContainText(priorGradingRisk);
    await expect(f.dialog).toContainText('جارٍ الحفظ: 1');
    await expect(firstChip).toHaveAttribute('data-tone', 'danger');
    expect(f.server.get('q1')).toBe(prior);
    other.release(200);
    await expect(f.dialog).not.toContainText('جارٍ الحفظ:');
    await expect(f.dialog).toContainText('تعذَّر الحفظ: 1');
    await expect(f.dialog).toContainText(priorGradingRisk);
    await expect(f.dialog).toContainText(missingOne);
    await expect(f.confirm).toBeEnabled();
    await expect(secondChip).toHaveAttribute('data-tone', 'positive');
    await expect(f.index).toHaveText('[01/02]');
    await screenshot(page, 'mixed-failed-and-acknowledged');

    await f.review.click();
    expect(f.submitted()).toBe(0);
    await expect(field).toHaveValue('');
    await field.focus();
    await field.blur();
    await expect(firstChip).toHaveAttribute('data-tone', 'positive');
    await expect(f.index).toHaveText('[01/02]');
    await expect(f.status).toContainText(missingOne);
    await expect(page.getByRole('button', { name: /السؤال 1 من 2.*بدون إجابة/u })).toBeVisible();
    expect(f.server.get('q1')).toBe('');
    expect(f.server.get('q2')).toBe(otherAnswer);
    expect(f.posted).toEqual([{ questionId: 'q1', answerText: '' }, { questionId: 'q2', answerText: otherAnswer }, { questionId: 'q1', answerText: '' }]);
    await f.q1.scrollIntoViewIfNeeded();
    await screenshot(page, 'blank-ack-still-unanswered');
    await f.submit.click();
    await expect(f.dialog).toContainText(missingOne);
    await expect(f.dialog).not.toContainText(unconfirmed);
    await expect(f.dialog).not.toContainText(priorGradingRisk);
    await expect(f.confirm).toBeEnabled();
    expect(f.submitted()).toBe(0);
  } finally {
    clearing.release(200);
    other.release(200);
  }
});
