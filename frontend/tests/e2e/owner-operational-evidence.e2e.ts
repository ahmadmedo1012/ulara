import { test, expect } from './fixtures/e2e';
import { CLIENT_ERRORS_PAGE, FEEDBACK_PAGE, OWNER_ALERTS } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

const createdAt = '2026-09-26T08:00:00.000Z';
const shown = [
  ...Array.from({ length: 48 }, (_, i) => ({
    ...OWNER_ALERTS[0]!, id: `p7-info-${i}`, severity: 'info', title: 'ROUTINE_FIXTURE', createdAt,
  })),
  { ...OWNER_ALERTS[0]!, id: 'p7-warning', severity: 'warning', title: 'WARNING_FIXTURE', createdAt },
  { ...OWNER_ALERTS[0]!, id: 'p7-error', severity: 'error', title: 'DB_TIMEOUT', createdAt },
];
const exactAlertFeed = { data: shown, meta: { total: 55, critical: 3, warning: 1 } };

test.use({ e2eRole: 'OWNER', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('the alert board distinguishes global totals from the visible triage list', async ({ page }) => {
  let writes = 0;
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/owner/alerts', fulfill: ({ route }) => route.fulfill({ json: exactAlertFeed }) },
    { method: 'POST', pattern: '**/api/v1/owner/alerts/*/resolve', fulfill: ({ route }) => {
      writes++;
      return route.fulfill({ status: 500 });
    } },
  ]);
  await page.goto('/owner/alerts');
  const urgent = page.getByRole('region', { name: 'أولوية عالية: حرج أو خطأ' });
  const routine = page.getByRole('region', { name: 'معلومات وتنبيهات أخرى' });
  await expect(page.locator('.owner-alert-window')).toContainText('50 من 55');
  await expect(page.getByText('أولوية عالية (حرج أو خطأ)', { exact: true }).locator('..').locator('.stat-value')).toHaveText('3');
  await expect(page.locator('.owner-alert-card')).toHaveCount(50);
  await expect(urgent.getByRole('article')).toHaveCount(1);
  await expect(routine.getByRole('article')).toHaveCount(48);
  await expect(urgent.getByText('خطأ', { exact: true })).toBeVisible();
  const namedButtons = await routine.getByRole('button', { name: /حلّ التنبيه:/ }).evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
  expect(new Set(namedButtons).size).toBe(48);
  const open = urgent.getByRole('button', { name: /حلّ التنبيه: مهلة قاعدة البيانات/ });
  await open.press('Enter');
  await expect(page.getByRole('dialog', { name: 'حلّ التنبيه التشغيلي' })).toContainText('مهلة قاعدة البيانات');
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  expect(writes).toBe(0);
});

test('dashboard and live monitor use exact meta when priority alerts are outside the preview', async ({ page }) => {
  const infoOnly = Array.from({ length: 50 }, (_, index) => ({
    ...shown[0]!, id: `p7-info-preview-${index}`, severity: 'info',
  }));
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/owner/alerts', fulfill: ({ route }) => route.fulfill({
      json: { data: infoOnly, meta: { total: 55, critical: 3, warning: 1 } },
    }) },
  ]);
  await page.goto('/owner/dashboard');
  await expect(page.locator('.owner-live-status')).toContainText('التنبيهات المفتوحة: 55');
  await expect(page.locator('.owner-live-status')).toHaveClass(/has-alerts/);
  const alertAction = page.getByRole('link', { name: 'تنبيهات تشغيليّة', exact: true });
  await expect(alertAction).toHaveAttribute('href', '/owner/alerts');
  await expect(alertAction.locator('..').locator('.pf-today-meta')).toContainText('أولوية عالية (حرج أو خطأ): 3');
  await page.goto('/owner/realtime');
  await expect(page.locator('.owner-live-status')).toContainText('التنبيهات المفتوحة: 55 · أولوية عالية (حرج أو خطأ): 3');
});

test('the alert board never promotes an uncounted preview into a global zero', async ({ page }) => {
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/owner/alerts', fulfill: ({ route }) => route.fulfill({ json: { data: [] } }) },
  ]);
  await page.goto('/owner/alerts');
  await expect(page.getByText('لا توجد تنبيهات في القائمة المعروضة')).toBeVisible();
  await expect(page.getByText('الإجمالي غير متاح', { exact: true })).toHaveCount(3);
  await expect(page.getByText(/النظام يعمل بشكل طبيعي/)).toHaveCount(0);
});

test('the feedback inbox discloses exact inert text and differentiates session diagnostics', async ({ page }) => {
  const literal = '<b>تجربة نصّية</b>';
  const note = `الوصف ${'سطر تجريبي طويل '.repeat(22)}\n${literal}`;
  const diagnostic = 'SESSION_KEPT reason=refresh_transient_network source=recovery';
  const fixture = { ...CLIENT_ERRORS_PAGE.data[0]!, kind: 'api_error', message: diagnostic,
    breadcrumbs: { rows: ['session:refresh:refresh_transient_network'] }, updateId: 'full-fixture-update-id', stack: 'trace sample' };
  const reports = { ...FEEDBACK_PAGE, data: FEEDBACK_PAGE.data.map((row, i) => ({ ...row, note: i === 0 ? note : row.note })) };
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/feedback?*', fulfill: ({ route }) => route.fulfill({ json: reports }) },
    { method: 'GET', pattern: '**/api/v1/client-errors?*', fulfill: ({ route }) => route.fulfill({ json: { ...CLIENT_ERRORS_PAGE, data: [fixture] } }) },
  ]);
  await page.goto('/owner/feedback');
  const report = page.getByRole('article', { name: /^مشكلة 1،/ });
  const fullNote = report.getByRole('region', { name: 'نص التقرير كما أُرسل' });
  const inspect = report.locator('summary');
  await expect(inspect).toHaveAccessibleName(/^عرض التقرير الكامل، مشكلة 1،/);
  await expect(fullNote).toBeHidden();
  await inspect.press('Enter');
  await expect(fullNote).toBeVisible();
  expect(await fullNote.textContent()).toBe(note);
  await expect(fullNote.locator('b')).toHaveCount(0);
  await expect(report.getByRole('button', { name: /^قيد المراجعة، مشكلة 1،/ })).toBeVisible();
  await inspect.press('Enter');
  await expect(fullNote).toBeHidden();

  const error = page.getByRole('article', { name: /^حدث تشخيصي 1،/ });
  await expect(error.getByText('تعذّر التحقّق من الجلسة مؤقتًا؛ لم يُسجَّل خروج')).toBeVisible();
  const raw = error.getByRole('region', { name: 'الرسالة الأصلية' });
  await expect(raw).toBeHidden();
  await error.locator('summary').press('Space');
  await expect(raw).toHaveText(diagnostic);
  await expect(error.getByRole('region', { name: 'معرّف التحديث وإصدار التشغيل' })).toContainText('full-fixture-update-id');
  await expect(error.getByRole('button', { name: /^علّم كمراجَع، حدث تشخيصي 1،/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
