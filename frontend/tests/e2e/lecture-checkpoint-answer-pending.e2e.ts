import { test, expect } from './fixtures/e2e';
import { CHECKPOINT_LECTURE, CHECKPOINT_LECTURE_ID, FIXED_NOW } from './fixtures/api-fixtures';
import { installStatefulApi, statefulFail, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT' });

const first = CHECKPOINT_LECTURE.checkpoints[0]!;
const second = { ...first, id: 'ckp_e2e_next', question: 'السؤال التالي: أيّ خوارزمية نختار؟' };
const firstResult = { correct: true, correctIndex: 0, explanation: 'شرح السؤال الأول فقط.' };
const secondResult = { correct: false, correctIndex: 1, explanation: 'شرح السؤال الثاني فقط.' };

for (const width of [390, 1440]) {
  test(`checkpoint responses stay with their question at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const requests: { id: string; payload: unknown }[] = [];
    let serverRecordedFirst = false;
    await installStatefulApi(page, [
      {
        method: 'GET', pattern: '**/api/v1/lectures/*',
        fulfill: async ({ route }) => statefulOk(route, {
          ...CHECKPOINT_LECTURE,
          checkpoints: [serverRecordedFirst ? { ...first, answers: [{ checkpointId: first.id }] } : first, second],
        }),
      },
      {
        method: 'POST', pattern: '**/api/v1/lectures/*/checkpoints/*/answer',
        fulfill: async ({ route, url }) => {
          const id = url.pathname.split('/').at(-2)!;
          requests.push({ id, payload: route.request().postDataJSON() });
          if (id === first.id) {
            await pending;
            await statefulOk(route, firstResult);
          } else if (requests.filter((entry) => entry.id === second.id).length === 1) {
            await statefulFail(route, 400, 'BAD_REQUEST', 'تعذّر إرسال الإجابة.');
          } else {
            await statefulOk(route, secondResult);
          }
        },
      },
    ]);
    try {
      await page.goto(`/student/lectures/${CHECKPOINT_LECTURE_ID}`);
      const firstDialog = page.getByRole('dialog', { name: `نقطة تفاعل: ${first.question}` });
      const secondDialog = page.getByRole('dialog', { name: `نقطة تفاعل: ${second.question}` });
      const continueLabel = 'متابعة المحاضرة';
      const firstWire = { id: first.id, payload: { answerIndex: 0 } };
      const secondWire = { id: second.id, payload: { answerIndex: 0 } };
      const openFromRail = (question: string) => page.locator('.cp-row').filter({ hasText: question }).click();
      await firstDialog.locator('.checkpoint-option').first().click();
      await expect.poll(() => requests).toEqual([firstWire]);
      await page.keyboard.press('Escape');
      await expect(secondDialog).toBeVisible();
      const firstResponse = page.waitForResponse((response) =>
        response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith(`/${first.id}/answer`));
      release();
      await (await firstResponse).finished();
      // A reconnect refetch can acknowledge Q1 before the student sees its
      // feedback. The rail must still allow them to open that feedback.
      serverRecordedFirst = true;
      await page.clock.setFixedTime(FIXED_NOW + 90_000);
      await context.setOffline(true);
      await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
      await context.setOffline(false);
      await expect(page.locator('.cp-row.done').filter({ hasText: first.question })).toBeAttached();

      // Revisit Q1 before checking Q2 again, to prove the application has
      // processed Q1's response, not merely that its HTTP promise resolved.
      await expect(secondDialog.getByRole('button', { name: continueLabel })).toHaveCount(0);
      await secondDialog.getByRole('button', { name: 'تخطّي' }).click();
      await openFromRail(first.question);
      await expect(firstDialog.getByRole('status')).toContainText(firstResult.explanation);
      await expect(firstDialog.locator('.checkpoint-option.correct')).toHaveCount(1);
      await firstDialog.getByRole('button', { name: continueLabel }).click();
      await openFromRail(second.question);
      await expect(secondDialog).toBeVisible();
      await expect(secondDialog.locator('.checkpoint-option').first()).toBeEnabled();
      await expect(secondDialog.getByRole('status')).toHaveCount(0);
      await expect(secondDialog.getByRole('button', { name: continueLabel })).toHaveCount(0);
      expect(requests).toEqual([firstWire]);

      await secondDialog.locator('.checkpoint-option').first().click();
      await expect(secondDialog.getByRole('alert')).toContainText('تعذّر إرسال الإجابة');
      await expect(secondDialog.locator('.checkpoint-option').first()).toBeEnabled();
      await secondDialog.locator('.checkpoint-option').first().click();
      await expect(secondDialog.getByRole('status')).toContainText(secondResult.explanation);
      await expect(secondDialog.getByText(firstResult.explanation)).toHaveCount(0);
      expect(requests).toEqual([firstWire, secondWire, secondWire]);
    } finally {
      release();
      await context.setOffline(false);
    }
  });
}
