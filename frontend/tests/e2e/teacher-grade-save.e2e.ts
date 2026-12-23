import { test, expect } from './fixtures/e2e';
import { OFFERING_GRADES, OFFERING_ID, TEACHER_OFFERINGS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'TEACHER' });

test('grade save confirms only the submitted offering and kind, without clearing other drafts', async ({ page }) => {
  const posts: unknown[] = [];
  let failResponse = () => {};
  let passResponse = () => {};
  const failPending = new Promise<void>((resolve) => { failResponse = resolve; });
  const successPending = new Promise<void>((resolve) => { passResponse = resolve; });
  const initial = OFFERING_GRADES[0]!;
  const midterm = {
    studentId: initial.studentId,
    kind: 'MIDTERM',
    score: 19,
    maxScore: 20,
    weight: 30,
    feedback: 'مسودة تقييم نصفي',
  };
  const otherOffering = TEACHER_OFFERINGS[1]!.id;
  const landed = { ...initial, score: '19', feedback: midterm.feedback };
  let saved = false;
  await installStatefulApi(page, [
    {
      method: 'GET',
      pattern: '**/api/v1/offerings/*/grades',
      fulfill: async ({ route, url }) => {
        const grades = url.pathname === `/api/v1/offerings/${otherOffering}/grades`
          ? []
          : saved ? [landed, ...OFFERING_GRADES.slice(1)] : OFFERING_GRADES;
        await statefulOk(route, grades);
      },
    },
    {
      method: 'POST',
      pattern: '**/api/v1/offerings/*/grades',
      fulfill: async ({ route, url }) => {
        expect(url.pathname).toBe(`/api/v1/offerings/${OFFERING_ID}/grades`);
        posts.push(route.request().postDataJSON());
        if (posts.length === 1) {
          await failPending;
          await statefulFail(route, 503, 'SERVICE_UNAVAILABLE', 'تعذّر حفظ الدرجات. حاول مرة أخرى.');
        } else {
          await successPending;
          saved = true;
          await statefulJson(route, 201, { data: [landed] });
        }
      },
    },
  ]);
  try {
    await page.goto('/teacher/grades');
    const entry = page.locator('#grade-entry');
    const scores = entry.locator('tbody input[type=number]');
    const score = scores.first();
    const feedback = entry.locator('tbody input[type=text]').first();
    const kind = entry.getByRole('combobox');
    const savedCopy = entry.getByText('تمّ حفظ الدرجات المسجَّلة في هذا النوع.', { exact: true });
    const error = entry.getByRole('alert').filter({ hasText: 'تعذّر حفظ الدرجات' });
    await expect(kind).toHaveValue('HOMEWORK');
    await score.fill('71');
    await feedback.fill('مسودة الواجب غير المرسلة');
    await kind.selectOption('MIDTERM');
    await expect(score).toHaveValue('17');
    await score.fill('19');
    await feedback.fill(midterm.feedback);
    await entry.getByRole('button', { name: 'حفظ الدرجات' }).click();
    await expect.poll(() => posts).toEqual([{ grades: [midterm] }]);
    await expect(entry.getByRole('button', { name: 'جارٍ الحفظ…' })).toBeDisabled();
    await expect(score).toBeDisabled();
    await expect(score).toHaveValue('19');
    await expect(feedback).toHaveValue(midterm.feedback);
    await expect(savedCopy).toHaveCount(0);
    await expect(error).toHaveCount(0);
    failResponse();
    await expect(error).toBeVisible();
    await expect(savedCopy).toHaveCount(0);
    await expect(score).toBeEnabled();
    await expect(score).toHaveValue('19');
    await expect(feedback).toHaveValue(midterm.feedback);
    await kind.selectOption('HOMEWORK');
    await expect(score).toHaveValue('71');
    await expect(feedback).toHaveValue('مسودة الواجب غير المرسلة');
    await kind.selectOption('MIDTERM');
    await expect(score).toHaveValue('19');
    await entry.getByRole('button', { name: 'حفظ الدرجات' }).click();
    await expect.poll(() => posts).toEqual([{ grades: [midterm] },{ grades: [midterm] }]);
    await expect(savedCopy).toHaveCount(0);
    await expect(entry.getByRole('button', { name: 'جارٍ الحفظ…' })).toBeDisabled();
    passResponse();
    await expect(savedCopy).toBeVisible();
    await expect(score).toHaveValue('19');
    await expect(feedback).toHaveValue(midterm.feedback);
    await kind.selectOption('HOMEWORK');
    await expect(score).toHaveValue('71');
    await expect(feedback).toHaveValue('مسودة الواجب غير المرسلة');
    await expect(savedCopy).toHaveCount(0);
    await score.fill('73');
    await feedback.fill('مسودة واجب أحدث');
    await kind.selectOption('MIDTERM');
    await expect(savedCopy).toBeVisible();

    const offering = page.getByRole('combobox', { name: 'المقرّر', exact: true });
    await offering.selectOption(otherOffering);
    await expect(score).toHaveValue('');
    await expect(savedCopy).toHaveCount(0);
    await score.fill('11');
    await offering.selectOption(OFFERING_ID);
    await expect(score).toHaveValue('19');
    await expect(savedCopy).toBeVisible();

    // Clearing a prefilled row is still an edit, even with no row to send.
    const otherFeedback = entry.locator('tbody input[type=text]').nth(1);
    await expect(scores.nth(1)).toHaveValue('12');
    await expect(otherFeedback).toHaveValue('راجع الأشجار');
    await scores.nth(1).fill('');
    await otherFeedback.fill('');
    await expect(scores.nth(1)).toHaveValue('');
    await expect(otherFeedback).toHaveValue('');
    await expect(entry.getByText('الصفوف الفارغة لا تُرسَل.', { exact: true })).toBeVisible();
    await expect(savedCopy).toHaveCount(0);
    expect(posts).toHaveLength(2);

    await scores.nth(1).fill('13');
    await otherFeedback.fill('راجع الأشجار');
    await expect(savedCopy).toHaveCount(0);
    await page.getByRole('button', { name: 'تراجع', exact: true }).click();
    await expect(score).toHaveValue('19');
    await expect(scores.nth(1)).toHaveValue('13');
    await expect(entry.getByText('صفان غير محفوظان')).toBeVisible();
    await kind.selectOption('HOMEWORK');
    await expect(score).toHaveValue('73');
    await expect(feedback).toHaveValue('مسودة واجب أحدث');
    await expect(savedCopy).toHaveCount(0);
    await kind.selectOption('MIDTERM');
    await offering.selectOption(otherOffering);
    await expect(score).toHaveValue('11');
    await expect(savedCopy).toHaveCount(0);
    expect(posts).toEqual([{ grades: [midterm] }, { grades: [midterm] }]);
  } finally {
    failResponse();
    passResponse();
  }
});
