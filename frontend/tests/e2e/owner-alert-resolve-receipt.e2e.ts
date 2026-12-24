import { test, expect } from './fixtures/e2e';
import { OWNER_ALERTS } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

const receipt = 'تمّ حلّ التنبيه';
const failure = 'تعذّر الحلّ مؤقتًا';

test.use({ e2eRole: 'OWNER', reducedMotion: 'reduce', themeSeed: 'dark' });

for (const width of [390, 1440]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    for (const path of ['confirmation', 'inline retry'] as const) {
      test(`a failed alert resolution is contained and ${path} success has a receipt`, async ({ page }) => {
        const row = { ...OWNER_ALERTS[0]!, id: 'synthetic-alert-resolution', title: 'DB_TIMEOUT', severity: 'error' };
        let resolved = false;
        let posts = 0;
        let failFirst!: () => void;
        const firstResponse = new Promise<void>((release) => { failFirst = release; });
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await installStatefulApi(page, [
          { method: 'GET', pattern: '**/api/v1/owner/alerts', fulfill: ({ route }) => route.fulfill({ json: {
            data: resolved ? [] : [row], meta: { total: resolved ? 0 : 1, critical: resolved ? 0 : 1, warning: 0 },
          } }) },
          { method: 'POST', pattern: `**/api/v1/owner/alerts/${row.id}/resolve`, fulfill: async ({ route }) => {
            if (++posts === 1) {
              await firstResponse;
              return route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE', message: failure } } });
            }
            resolved = true;
            return route.fulfill({ json: { data: { ...row, resolvedAt: '2026-09-26T08:03:00.000Z' } } });
          } },
        ]);
        await page.goto('/owner/alerts');
        const open = page.getByRole('button', { name: /^حلّ التنبيه: مهلة قاعدة البيانات/ });
        const dialog = page.getByRole('dialog', { name: 'حلّ التنبيه التشغيلي' });
        const confirm = dialog.getByRole('button', { name: 'حلّ التنبيه', exact: true });
        await open.click();
        await confirm.click();
        try {
          await expect.poll(() => posts).toBe(1);
          await expect(dialog.getByRole('button', { name: 'جارٍ…', exact: true })).toBeDisabled();
          await expect(dialog.getByRole('button', { name: 'إلغاء' })).toBeDisabled();
          await page.keyboard.press('Escape');
          await expect(dialog).toBeVisible();
        } finally {
          failFirst();
        }
        await expect(dialog).toBeHidden();
        await expect(page.getByText(failure, { exact: true })).toBeVisible();
        await expect(page.getByText(receipt, { exact: true })).toHaveCount(0);
        const retry = page.getByRole('button', { name: /^إعادة محاولة حلّ التنبيه:/ });
        await expect(retry).toBeEnabled();
        if (path === 'confirmation') {
          await open.click();
          await confirm.click();
        } else {
          await retry.click();
        }
        await expect(page.getByText('لا توجد تنبيهات مفتوحة', { exact: true })).toBeVisible();
        expect(posts).toBe(2);
        expect.soft(errors).toEqual([]);
        await expect(page.getByText(receipt, { exact: true })).toBeVisible();
      });
    }
  });
}
