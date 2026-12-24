import { test, expect } from './fixtures/e2e';
import { TEMPLATE_ATTEMPTS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulFail, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'TEACHER' });

for (const width of [390, 1440]) {
  test(`manual exam grading freezes the submitted verdict and note at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const attempt = TEMPLATE_ATTEMPTS[0]!;
    const answer = attempt.pendingAnswers[0]!;
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const posts: unknown[] = [];
    const feedback = 'ملاحظة تخص هذا الحكم.';
    const payload = { answers: [{ answerId: answer.answerId, isCorrect: true, feedback }] };
    await installStatefulApi(page, [{
      method: 'POST', pattern: '**/api/v1/exams/attempts/*/grade',
      fulfill: async ({ route }) => {
        posts.push(route.request().postDataJSON());
        if (posts.length === 1) {
          await held;
          await statefulFail(route, 400, 'BAD_REQUEST', 'تعذّر حفظ التصحيح التجريبي.');
        } else {
          await statefulOk(route, { score: 5, maxScore: 20, status: 'GRADED', passed: false });
        }
      },
    }]);
    try {
      await page.goto('/teacher/exams/1');
      await page.getByRole('button', { name: 'تصحيح', exact: true }).click();
      const modal = page.getByRole('dialog', { name: `تصحيح محاولة: ${attempt.studentName}` });
      const correct = modal.getByRole('button', { name: 'صحيحة', exact: true });
      const wrong = modal.getByRole('button', { name: 'خاطئة', exact: true });
      const note = modal.getByRole('textbox', { name: 'ملاحظة على إجابة السؤال 1' });
      const save = modal.getByRole('button', { name: 'حفظ التصحيح واعتماد الدرجة', exact: true });
      await correct.click();
      await note.fill(feedback);
      await expect(save).toBeEnabled();
      await modal.locator('form').evaluate((form: HTMLFormElement) => {
        form.requestSubmit();
        form.requestSubmit();
      });
      await expect.poll(() => posts).toEqual([payload]);
      await expect(wrong).toBeDisabled({ timeout: 3000 });
      await expect(correct).toBeDisabled();
      await expect(note).toBeDisabled();
      await expect(modal.getByRole('button', { name: 'جارٍ اعتماد الدرجة…' })).toBeDisabled();
      await expect(correct).toHaveAttribute('aria-pressed', 'true');
      await expect(note).toHaveValue(feedback);
      await page.keyboard.press('Escape');
      await expect(modal).toBeVisible();
      await modal.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
      release();
      await expect(modal.getByRole('alert')).toContainText('تعذّر حفظ التصحيح التجريبي.');
      await expect(wrong).toBeEnabled();
      await expect(note).toBeEnabled();
      await expect(correct).toHaveAttribute('aria-pressed', 'true');
      await expect(note).toHaveValue(feedback);
      expect(posts).toEqual([payload]);
      await save.click();
      await expect(modal.getByRole('status')).toContainText('اعتُمدت الدرجة النهائية');
      expect(posts).toEqual([payload, payload]);
    } finally {
      release();
    }
  });
}
