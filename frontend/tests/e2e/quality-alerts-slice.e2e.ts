import { test, expect } from './fixtures/e2e';
import { QUALITY_ALERTS } from './fixtures/api-fixtures';

test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('severity distinguishes alerts outside the first slice from a true zero', async ({ page }) => {
  const counts = { critical: 20, warning: 0, info: 2, total: 22 };
  const alerts = Array.from({ length: 20 }, (_, index) => ({
    ...QUALITY_ALERTS.alerts[1]!, id: `critical-${index}`, title: `تنبيه تجريبي حرج ${index + 1}`,
  }));
  const requests: string[] = [];
  await page.route((url) => url.pathname === '/api/v1/quality/alerts', (route) => {
    requests.push(new URL(route.request().url()).search);
    return route.fulfill({ json: { data: { alerts, counts } } });
  });
  await page.goto('/quality/alerts');
  const filters = page.getByRole('group', { name: 'تصفية التنبيهات بحسب الشدّة' });
  const list = page.locator('section').filter({ has: filters });
  await expect(list.getByText(/تُعرض أول 20/)).toBeVisible();
  await expect(list.locator('.qlt-alert-row')).toHaveCount(20);

  const info = filters.getByRole('button', { name: /معلومة/ });
  await expect(info).toContainText('2');
  await info.click();
  const outside = list.getByText('تنبيهات هذه الشدّة ليست ضمن القائمة المعروضة.', { exact: true });
  const none = list.getByText('لا تنبيهات بهذه الشدّة.', { exact: true });
  await expect(outside).toBeVisible();
  await expect(none).toHaveCount(0);
  await expect(list.locator('.qlt-alert-row')).toHaveCount(0);

  const warning = filters.getByRole('button', { name: /تحذير/ });
  await expect(warning).toContainText('0');
  await warning.click();
  await expect(none).toBeVisible();
  await expect(outside).toHaveCount(0);
  expect(requests).toEqual(['']);
});

test('a partially loaded severity retains visible rows and says how many are shown', async ({ page }) => {
  const counts = { critical: 19, warning: 2, info: 0, total: 21 };
  const critical = Array.from({ length: 19 }, (_, index) => ({ ...QUALITY_ALERTS.alerts[1]!, id: `critical-${index}` }));
  const warning = QUALITY_ALERTS.alerts[0]!;
  await page.route((url) => url.pathname === '/api/v1/quality/alerts', (route) =>
    route.fulfill({ json: { data: { alerts: [...critical, warning], counts } } }));
  await page.goto('/quality/alerts');
  await page.getByRole('button', { name: /تحذير/ }).click();
  await expect(page.getByText('المعروض لهذه الشدّة: 1 من 2.', { exact: true })).toBeVisible();
  await expect(page.getByText(warning.title, { exact: true })).toBeVisible();
});
