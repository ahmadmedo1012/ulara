import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { CLIENT_ERRORS_PAGE } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

test.use({ e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('mobile review is an explicit decision, even if another owner already reviewed the error', async ({ page }) => {
  const item = CLIENT_ERRORS_PAGE.data[0]!;
  let reviewed = false;
  const decisions: Array<{ reviewed: boolean } | null> = [];
  const row = () => ({ ...item, reviewedAt: reviewed ? item.createdAt : null });
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/client-errors?*', fulfill: async ({ route }) => {
      await route.fulfill({ json: { data: [row()], meta: { ...CLIENT_ERRORS_PAGE.meta, unreviewed: reviewed ? 0 : 1 } } });
    } },
    { method: 'PATCH', pattern: `**/api/v1/client-errors/${item.id}/reviewed`, fulfill: async ({ route }) => {
      const body = (route.request().postDataJSON() ?? null) as { reviewed: boolean } | null;
      decisions.push(body);
      reviewed = body?.reviewed ?? !reviewed;
      await route.fulfill({ json: { data: row() } });
    } },
  ]);
  await page.goto(`${ROUTES.ownerFeedback}?mobileReviewed=all`);
  const card = page.getByRole('article').filter({ hasText: item.message });
  const mark = card.getByRole('button', { name: /^علّم كمراجَع،/ });
  const unmark = card.getByRole('button', { name: /^إرجاع كجديد،/ });
  await expect(mark).toBeEnabled();

  // The other owner's decision lands after our row loads, before our click.
  reviewed = true;
  await mark.click();
  await expect(card).toHaveAttribute('data-reviewed', 'yes');
  expect(decisions).toEqual([{ reviewed: true }]);

  await unmark.click();
  await expect(card).toHaveAttribute('data-reviewed', 'no');
  expect(decisions).toEqual([{ reviewed: true }, { reviewed: false }]);
});
