import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { CLIENT_ERRORS_PAGE, FEEDBACK_PAGE } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

const reportNote = (status: string, page: number) => `تقرير تجريبي ${status} · ${page}`;
const mobileMessage = (reviewed: string, page: number) => `خطأ تجريبي ${reviewed} · ${page}`;

async function mockInbox(page: Page) {
  const reports: string[] = [];
  const mobile: string[] = [];
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/feedback?*', fulfill: async ({ route, url }) => {
      const status = url.searchParams.get('status') ?? 'all';
      const page = Number(url.searchParams.get('page'));
      reports.push(`${status}@${page}`);
      const data = [{ ...FEEDBACK_PAGE.data[1]!, id: `report-${status}-${page}`, status: status === 'all' ? 'open' : status, note: reportNote(status, page) }];
      await route.fulfill({ json: { data, meta: { page, total: 60, totalPages: 3 } } });
    } },
    { method: 'GET', pattern: '**/api/v1/client-errors?*', fulfill: async ({ route, url }) => {
      const reviewed = url.searchParams.get('reviewed') ?? '';
      const page = Number(url.searchParams.get('page'));
      mobile.push(`${reviewed}@${page}`);
      const error = CLIENT_ERRORS_PAGE.data[0]!;
      const data = [{ ...error, id: `mobile-${reviewed}-${page}`, reviewedAt: reviewed === 'yes' ? error.createdAt : null, message: mobileMessage(reviewed, page) }];
      await route.fulfill({ json: { data, meta: { page, total: 60, totalPages: 3, unreviewed: 20 } } });
    } },
  ]);
  return { reports, mobile };
}

test.use({ e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('Activity and one Back restore both independent Feedback inbox positions without opening a row', async ({ page }) => {
  await mockInbox(page);
  await page.goto(`${ROUTES.ownerFeedback}?ref=operations`);
  const reports = page.locator('section').filter({ has: page.getByRole('heading', { name: 'التقارير', exact: true }) });
  const mobile = page.locator('section').filter({ has: page.getByRole('heading', { name: 'أخطاء تطبيق الجوّال', exact: true }) });
  await expect(reports.getByText(reportNote('all', 1), { exact: true })).toBeVisible();
  const historyLength = await page.evaluate(() => history.length);

  await reports.getByRole('group').getByRole('button', { name: 'قيد المراجعة', exact: true }).click();
  await reports.getByRole('button', { name: 'الصفحة 2', exact: true }).click();
  await expect(reports.getByText(reportNote('triage', 2), { exact: true })).toBeVisible();
  const scroller = page.locator('.main > .content');
  const scrollTop = () => scroller.evaluate((el) => el.scrollTop);
  const reviewed = mobile.getByRole('group').getByRole('button', { name: 'المُراجَعة', exact: true });
  await reviewed.evaluate((el) => { if (el instanceof HTMLElement) el.scrollIntoView({ block: 'center' }); });
  await expect.poll(scrollTop).toBeGreaterThan(300);
  const filterTop = await scrollTop();
  await reviewed.click();
  await expect(mobile.getByText(mobileMessage('yes', 1), { exact: true })).toBeVisible();
  await expect.poll(scrollTop).toBeGreaterThanOrEqual(filterTop - 80);

  const thirdPage = mobile.getByRole('button', { name: 'الصفحة 3', exact: true });
  await thirdPage.evaluate((el) => { if (el instanceof HTMLElement) el.scrollIntoView({ block: 'center' }); });
  await expect.poll(scrollTop).toBeGreaterThan(300);
  const pageTop = await scrollTop();
  await thirdPage.click();
  await expect(mobile.getByText(mobileMessage('yes', 3), { exact: true })).toBeVisible();
  await expect.poll(scrollTop).toBeGreaterThanOrEqual(pageTop - 80);

  const savedUrl = page.url();
  expect(Object.fromEntries(new URL(savedUrl).searchParams)).toEqual({
    ref: 'operations', reportStatus: 'triage', reportPage: '2', mobileReviewed: 'yes', mobilePage: '3',
  });
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  const detail = reports.locator('details');
  await detail.locator('summary').click();
  await expect(detail).toHaveAttribute('open', '');
  await expect(page).toHaveURL(savedUrl);

  await page.getByRole('link', { name: 'سجلّ النشاط', exact: true }).click();
  await expect(page).toHaveURL(/\/owner\/activity$/);
  await expect(page.getByRole('heading', { name: 'سجل النشاط والمراقبة', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(savedUrl);
  await expect(reports.getByText(reportNote('triage', 2), { exact: true })).toBeVisible();
  await expect(mobile.getByText(mobileMessage('yes', 3), { exact: true })).toBeVisible();
  await expect(detail).toHaveJSProperty('open', false);
  await expect(reports.locator('[aria-current="page"]')).toHaveText('2');
  await expect(mobile.locator('[aria-current="page"]')).toHaveText('3');

  await reports.getByRole('group').getByRole('button', { name: 'الكل', exact: true }).click();
  await expect(reports.getByText(reportNote('all', 1), { exact: true })).toBeVisible();
  await expect(mobile.getByText(mobileMessage('yes', 3), { exact: true })).toBeVisible();
  expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({
    ref: 'operations', mobileReviewed: 'yes', mobilePage: '3',
  });
});

test('invalid filter and page URL values fall back per feed without changing valid peer values', async ({ page }) => {
  const calls = await mockInbox(page);
  const cases = [
    { query: 'reportStatus=unknown&reportPage=0&mobileReviewed=all&mobilePage=3', report: ['all', 1], mobile: ['all', 3] },
    { query: 'reportStatus=fixed&reportPage=2&mobileReviewed=unknown&mobilePage=9007199254740992', report: ['fixed', 2], mobile: ['no', 1] },
    { query: 'reportPage=2.5&mobilePage=2e0', report: ['all', 1], mobile: ['no', 1] },
  ] as const;
  for (const sample of cases) {
    calls.reports.length = 0;
    calls.mobile.length = 0;
    await page.goto(`${ROUTES.ownerFeedback}?${sample.query}`);
    await expect(page.getByText(reportNote(sample.report[0], sample.report[1]), { exact: true })).toBeVisible();
    await expect(page.getByText(mobileMessage(sample.mobile[0], sample.mobile[1]), { exact: true })).toBeVisible();
    expect([...new Set(calls.reports)]).toEqual([sample.report.join('@')]);
    expect([...new Set(calls.mobile)]).toEqual([sample.mobile.join('@')]);
  }
});
