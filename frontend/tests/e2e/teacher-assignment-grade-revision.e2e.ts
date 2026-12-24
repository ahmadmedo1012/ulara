import { test, expect } from './fixtures/e2e';
import { FIXED_NOW, PENDING_SUBMISSIONS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'TEACHER' });

test('an open grading dialog requires re-review when the refreshed answer changes', async ({ page, context }) => {
  const first = PENDING_SUBMISSIONS[0]!;
  const previous = { ...first, textAnswer: 'إجابة النسخة الأولى: الخوارزمية أ' };
  // Same arrival timestamp on purpose: the answer itself must also be compared.
  const current = { ...first, textAnswer: 'إجابة النسخة الجديدة: الخوارزمية ب' };
  const reads: string[] = [];
  const attempts: string[] = [];
  let revision: typeof previous | null = previous;
  await installStatefulApi(page, [
    {
      method: 'GET', pattern: '**/api/v1/teacher/me/pending-submissions',
      fulfill: async ({ route }) => {
        reads.push(revision?.textAnswer ?? 'omitted');
        await statefulOk(route, revision ? [revision] : []);
      },
    },
    {
      method: 'POST', pattern: '**/api/v1/submissions/*/grade',
      fulfill: async ({ route, url }) => {
        attempts.push(url.pathname);
        await route.abort();
      },
    },
  ]);
  const refetchAfterReconnect = async (now: number, expectedContent: string) => {
    const after = reads.length;
    await page.clock.setFixedTime(now);
    await context.setOffline(true);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
    await context.setOffline(false);
    await expect.poll(() => reads.slice(after)).toContain(expectedContent);
  };
  try {
    await page.goto('/teacher/assignments');
    await page.getByRole('button', { name: 'تصحيح', exact: true }).click();
    const modal = page.getByRole('dialog');
    const score = modal.getByRole('spinbutton');
    const feedback = modal.getByRole('textbox');
    const save = modal.getByRole('button', { name: 'حفظ الدرجة', exact: true });
    const warning = modal.getByRole('alert').filter({ hasText: 'تغيّر هذا التسليم أثناء مراجعته.' });
    const latest = modal.getByRole('button', { name: 'عرض الإجابة المحدّثة', exact: true });
    await expect(modal.getByText(previous.textAnswer)).toBeVisible();
    await score.fill('9');
    await feedback.fill('ملاحظات على النسخة الأولى');
    await refetchAfterReconnect(FIXED_NOW + 90_000, previous.textAnswer);
    await expect(warning).toHaveCount(0);
    await expect(save).toBeEnabled();
    await expect(score).toHaveValue('9');

    revision = current;
    await refetchAfterReconnect(FIXED_NOW + 180_000, current.textAnswer);
    await expect(warning).toBeVisible();
    await expect(modal.getByText(previous.textAnswer)).toBeVisible();
    await expect(modal.getByText(current.textAnswer)).toHaveCount(0);
    await expect(save).toHaveCount(0);
    await expect(score).toBeDisabled();
    await expect(score).toHaveValue('9');
    await expect(feedback).toHaveValue('ملاحظات على النسخة الأولى');
    await modal.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
    expect(attempts).toEqual([]);

    // The queue is capped and pending-only. When it omits a previously
    // detected new version, the open draft must not become saveable again.
    revision = null;
    await refetchAfterReconnect(FIXED_NOW + 270_000, 'omitted');
    await expect(warning).toContainText('الإجابة المحدّثة غير متاحة في قائمة الانتظار الآن.');
    await expect(save).toHaveCount(0);
    await expect(latest).toHaveCount(0);
    await expect(score).toBeDisabled();
    await expect(score).toHaveValue('9');
    await expect(feedback).toHaveValue('ملاحظات على النسخة الأولى');
    await modal.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
    expect(attempts).toEqual([]);

    revision = current;
    await refetchAfterReconnect(FIXED_NOW + 360_000, current.textAnswer);
    await expect(latest).toBeVisible();
    await expect(save).toHaveCount(0);
    await latest.click();
    await expect(modal.getByText(current.textAnswer)).toBeVisible();
    await expect(modal.getByText(previous.textAnswer)).toHaveCount(0);
    await expect(modal.getByRole('alert')).toHaveCount(0);
    await expect(modal.locator('.grade-answer')).toBeFocused();
    await expect(score).toHaveValue('');
    await expect(feedback).toHaveValue('');
    await expect(save).toBeEnabled();
    await score.fill('16');

    // A later revision with identical text but a different submission time is also stale.
    revision = { ...current, submittedAt: new Date(FIXED_NOW + 181_000).toISOString() };
    await refetchAfterReconnect(FIXED_NOW + 450_000, current.textAnswer);
    await expect(warning).toBeVisible();
    await expect(save).toHaveCount(0);
    expect(attempts).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});
