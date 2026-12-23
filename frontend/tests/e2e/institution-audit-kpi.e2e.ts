import { ROUTES } from '../../src/lib/routes';
import { AUDIT_LOGS_PAGE } from './fixtures/api-fixtures';
import { test, expect } from './fixtures/e2e';

const auditUrl = (url: URL) => url.pathname.endsWith('/institutional/audit-logs');
const exactAction = 'governance.document.upload';

test.use({ e2eRole: 'ADMIN', reducedMotion: 'reduce' });

test('keeps audit totals unknown while filtered results are pending or unavailable, then retries the same GET', async ({ page }) => {
  let releaseFilter!: () => void;
  const filterPending = new Promise<void>((resolve) => { releaseFilter = resolve; });
  let recovered = false;
  await page.route(auditUrl, async (route) => {
    const action = new URL(route.request().url()).searchParams.get('action');
    if (!action) {
      await route.fulfill({ json: AUDIT_LOGS_PAGE });
      return;
    }
    await filterPending;
    if (recovered) {
      await route.fulfill({ json: { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } } });
    } else {
      await route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } });
    }
  });

  await page.goto(ROUTES.institutionAudit);
  const kpis = page.getByRole('group', { name: 'مؤشرات', exact: true });
  const values = kpis.locator('.sg-kpi-value');
  const pageDelta = kpis.locator('.sg-kpi').filter({ hasText: 'الصفحة الحالية' }).locator('.sg-kpi-delta');
  const retry = page.getByRole('button', { name: 'إعادة المحاولة', exact: true });
  await expect(values).toHaveText(['3', '1', '0']);

  const filteredRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return auditUrl(url) && url.searchParams.get('action') === exactAction;
  });
  try {
    await page.getByRole('textbox', { name: 'تصفية بالإجراء (مطابقة تامّة)', exact: true }).fill(exactAction);
    await filteredRequest;
    await expect(values).toHaveText(['—', '—', '1']);
    await expect(pageDelta).toHaveCount(0);
  } finally {
    releaseFilter();
  }
  const original = await filteredRequest;
  expect(original.method()).toBe('GET');
  expect(new URL(original.url()).searchParams.get('page')).toBe('1');

  // Wait for the error UI, after the app's own automatic 503 retry.
  await expect(retry).toBeVisible();
  await expect(values).toHaveText(['—', '—', '1']);
  await expect(pageDelta).toHaveCount(0);
  recovered = true;
  const [replayed] = await Promise.all([
    page.waitForRequest((request) => auditUrl(new URL(request.url()))),
    retry.press('Enter'),
  ]);
  expect(replayed.method()).toBe('GET');
  expect(replayed.url()).toBe(original.url());
  await expect(page.getByText('لا سجلات في هذا النطاق', { exact: true })).toBeVisible();
  await expect(values).toHaveText(['0', '1', '1']);
  await expect(pageDelta).toHaveText('من 1');
  await expect(retry).toHaveCount(0);
});

test('shows a 403 permission wall without reporting zero or offering retry', async ({ page }) => {
  await page.route(auditUrl, (route) => route.fulfill({ status: 403, json: { error: { code: 'FORBIDDEN' } } }));
  await page.goto(ROUTES.institutionAudit);
  await expect(page.getByRole('heading', { name: 'لا تملك صلاحية الوصول', exact: true })).toBeVisible();
  const kpis = page.getByRole('group', { name: 'مؤشرات', exact: true });
  await expect(kpis.locator('.sg-kpi-value')).toHaveText(['—', '—', '0']);
  await expect(page.getByRole('button', { name: 'إعادة المحاولة', exact: true })).toHaveCount(0);
});
