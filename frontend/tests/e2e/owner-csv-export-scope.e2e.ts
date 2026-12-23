import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/e2e';

const SEARCH_NAME = 'ابحث بالاسم أو البريد الإلكتروني…';
const TERM = 'fixture-search';

async function mockExports(page: Page) {
  const requests: URL[] = [];
  await page.route((url) => url.pathname === '/api/v1/users/export', async (route) => {
    requests.push(new URL(route.request().url()));
    await route.fulfill({
      contentType: 'text/csv; charset=utf-8',
      headers: { 'X-Export-Rows': '1' },
      body: 'id,email\nfixture-account,account@example.test\n',
    });
  });
  return requests;
}

test.use({ e2eRole: 'OWNER' });

for (const [role, width, height, themeSeed, description] of [
  ['ALL', 1280, 800, 'light', 'جميع الأدوار'],
  ['STUDENT', 320, 760, 'dark', 'فئة «طلاب» فقط'],
] as const) {
  test.describe(`${role} ${width} ${themeSeed}`, () => {
    test.use({ viewport: { width, height }, themeSeed, colorScheme: themeSeed, reducedMotion: 'reduce' });

    test('discloses CSV scope and waits for explicit keyboard confirmation', async ({ page }) => {
      const requests = await mockExports(page);
      await page.goto('/owner/users');
      if (role === 'STUDENT') {
        await page.getByRole('group', { name: 'تصفية حسب الدور' })
          .getByRole('button', { name: 'طلاب', exact: true }).click();
      }
      const search = page.getByRole('searchbox', { name: SEARCH_NAME, exact: true });
      const roster = page.waitForRequest((request) => {
        const url = new URL(request.url());
        return url.pathname === '/api/v1/owner/users' && url.searchParams.get('q') === TERM;
      });
      await search.fill(TERM);
      await roster;
      const exportButton = page.getByRole('button', { name: /^تصدير CSV/ });
      const dialog = page.getByRole('dialog', { name: 'نطاق تصدير CSV' });
      const cancel = dialog.getByRole('button', { name: 'إلغاء' });
      const proceed = dialog.getByRole('button', { name: 'متابعة التصدير' });

      await exportButton.focus();
      await exportButton.press('Enter');
      await expect(dialog).toHaveAccessibleDescription(
        `نطاق الملف: ${description}. لن يُطبَّق البحث النصّي الحالي على التصدير.`,
      );
      await expect(cancel).toBeFocused();
      expect(requests).toHaveLength(0);
      await cancel.press('Enter');
      await expect(dialog).toBeHidden();
      await expect(exportButton).toBeFocused();
      await expect(search).toHaveValue(TERM);
      expect(requests).toHaveLength(0);

      await exportButton.press('Enter');
      await expect(cancel).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(exportButton).toBeFocused();
      expect(requests).toHaveLength(0);

      await exportButton.press('Enter');
      await expect(cancel).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(proceed).toBeFocused();
      const download = page.waitForEvent('download');
      await proceed.press('Enter');
      expect((await download).suggestedFilename()).toMatch(/\.csv$/);
      await expect(dialog).toBeHidden();
      await expect(search).toHaveValue(TERM);
      expect(requests).toHaveLength(1);
      expect(Object.fromEntries(requests[0]!.searchParams)).toEqual(
        role === 'ALL' ? { format: 'csv' } : { format: 'csv', role },
      );
    });
  });
}

test('keeps direct role-scoped download when no text search applies', async ({ page }) => {
  const requests = await mockExports(page);
  await page.goto('/owner/users');
  await page.getByRole('group', { name: 'تصفية حسب الدور' })
    .getByRole('button', { name: 'طلاب', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /^تصدير CSV/ }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  await expect(page.getByRole('dialog', { name: 'نطاق تصدير CSV' })).toHaveCount(0);
  expect(requests).toHaveLength(1);
  expect(Object.fromEntries(requests[0]!.searchParams)).toEqual({ format: 'csv', role: 'STUDENT' });
});
