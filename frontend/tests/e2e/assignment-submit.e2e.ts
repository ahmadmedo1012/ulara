/**
 * assignment-submit.e2e.ts — the student's assignment submission (r380).
 *
 * /student/courses lists the agenda's open assignments; "تسليم" opens
 * the modal. An empty draft is refused inline with NO network call; a
 * valid text answer posts exactly once with the exact body shape.
 */
import { test, expect } from './fixtures/e2e';
import { OFFERING_ID } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT' });

test.describe('تسليم واجب', () => {
  test('مسوّدة فارغة تُرفض محليًا، والإجابة النصية تُرسل مرة واحدة', async ({ page }) => {
    const posts: Array<{ url: string; body: Record<string, unknown> }> = [];
    await installStatefulApi(page, [
      {
        method: 'POST',
        pattern: '**/api/v1/offerings/*/assignments/*/submit',
        fulfill: async ({ route, url }) => {
          posts.push({ url: url.pathname, body: route.request().postDataJSON() as Record<string, unknown> });
          await statefulOk(route, { id: 'sub_e2e_1', status: 'SUBMITTED', submittedAt: new Date().toISOString() });
        },
      },
    ]);
    await page.goto('/student/courses');
    await page.getByRole('button', { name: /تسليم/ }).first().click();
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();

    /* empty draft → inline refusal, zero requests */
    await modal.getByRole('button', { name: 'تسليم الواجب' }).click();
    await expect(modal.getByText(/أدخل إجابة نصية أو رابط ملف/)).toBeVisible();
    expect(posts).toHaveLength(0);

    /* a non-https link is refused too */
    await modal.getByPlaceholder('https://…').fill('http://insecure.example/x');
    await modal.getByPlaceholder('اكتب إجابتك هنا…').fill('');
    await modal.getByRole('button', { name: 'تسليم الواجب' }).click();
    await expect(modal.getByText(/https:\/\//).first()).toBeVisible();
    expect(posts).toHaveLength(0);

    /* valid text answer → one POST, exact body */
    await modal.getByPlaceholder('https://…').fill('');
    await modal.getByPlaceholder('اكتب إجابتك هنا…').fill('حل الواجب الأول');
    await modal.getByRole('button', { name: 'تسليم الواجب' }).click();
    await expect.poll(() => posts.length, { timeout: 8000 }).toBe(1);
    expect(posts[0]!.url).toMatch(new RegExp(`/offerings/${OFFERING_ID}/assignments/[^/]+/submit$`));
    expect(posts[0]!.body).toEqual({ textAnswer: 'حل الواجب الأول' });
  });
});
