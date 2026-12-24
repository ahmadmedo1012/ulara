import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { FEEDBACK_PAGE } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

test.use({ e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('a conflicting report decision displays the failure and blocks stale controls until the inbox refreshes', async ({ page }) => {
  const report = FEEDBACK_PAGE.data[0]!;
  let serverFixed = false;
  let refreshRequested = false;
  let releaseRefresh!: () => void;
  const pendingRefresh = new Promise<void>((resolve) => { releaseRefresh = resolve; });
  const attempts: unknown[] = [];
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/feedback?*', fulfill: async ({ route }) => {
      if (serverFixed) {
        refreshRequested = true;
        await pendingRefresh;
      }
      await route.fulfill({ json: {
        ...FEEDBACK_PAGE, data: [{ ...report, status: serverFixed ? 'fixed' : 'open' }],
      } });
    } },
    { method: 'PATCH', pattern: `**/api/v1/feedback/${report.id}`, fulfill: async ({ route }) => {
      attempts.push(route.request().postDataJSON());
      await route.fulfill({ status: 409, json: { error: { code: 'CONFLICT', message: 'لا يمكن الانتقال إلى هذه الحالة من الحالة الحالية' } } });
    } },
  ]);
  try {
    await page.goto(ROUTES.ownerFeedback);
    const card = page.getByRole('article').filter({ hasText: report.note });
    const review = card.getByRole('button', { name: /^قيد المراجعة،/ });
    await expect(review).toBeEnabled();
    serverFixed = true; // The other writer's state changes after the page renders.
    await review.click();
    await expect(page.getByText('تغيّرت حالة التقرير قبل حفظ الإجراء. تحقّق من حالته الحالية.', { exact: true })).toBeVisible();
    await expect.poll(() => refreshRequested).toBe(true);
    await expect(review).toBeDisabled();
    expect(attempts).toEqual([{ status: 'triage' }]);

    releaseRefresh();
    await expect(card.getByText('أُصلح', { exact: true })).toBeVisible();
    await expect(review).toHaveCount(0);
  } finally {
    releaseRefresh();
  }
});
