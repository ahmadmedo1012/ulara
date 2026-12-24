import type { Route } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail } from './fixtures/mock-transport';

test.use({ e2eRole: 'TEACHER' });

for (const mode of ['file', 'link'] as const) {
  test(`material ${mode} save keeps the form locked until the active request settles`, async ({ page }) => {
    let releaseRequest!: () => void;
    const pendingRequest = new Promise<void>((resolve) => { releaseRequest = resolve; });
    const requests: string[] = [];
    await installStatefulApi(page, [
      ...[
        { channel: 'file', pattern: '**/api/v1/offerings/*/materials/file?*' },
        { channel: 'link', pattern: '**/api/v1/offerings/*/materials' },
      ].map(({ channel, pattern }) => ({
        method: 'POST', pattern,
        fulfill: async ({ route }: { route: Route }) => {
          requests.push(channel);
          await pendingRequest;
          await statefulFail(route, 400, 'BAD_REQUEST', 'تعذّر حفظ المادة التجريبية.');
        },
      })),
    ]);
    try {
      await page.goto('/teacher/materials');
      await page.getByRole('button', { name: 'إضافة مادة', exact: true }).click();
      const modal = page.getByRole('dialog', { name: 'إضافة مادة تعليمية' });
      const modes = modal.getByRole('group', { name: 'طريقة إضافة المادة' });
      const fileMode = modes.getByRole('button', { name: 'ملف PDF', exact: true });
      const linkMode = modes.getByRole('button', { name: 'رابط خارجي', exact: true });
      const current = mode === 'file' ? fileMode : linkMode;
      const other = mode === 'file' ? linkMode : fileMode;
      const file = modal.locator('input[type=file]');
      const link = modal.getByRole('textbox', { name: 'الرابط (https)' });
      const name = modal.getByRole('textbox', { name: 'اسم المادة' });
      if (mode === 'file') {
        await file.setInputFiles({ name: 'fixture.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') });
      } else {
        await linkMode.click();
        await link.fill('https://example.invalid/fixture.pdf');
      }
      await name.fill('مادة تجريبية');
      await expect(modal.getByRole('button', { name: 'إضافة المادة', exact: true })).toBeEnabled();
      // Two native submit events in the same browser task, before pending paints.
      await modal.locator('form').evaluate((form: HTMLFormElement) => {
        form.requestSubmit();
        form.requestSubmit();
      });
      await expect.poll(() => requests).toEqual([mode]);
      await expect(other).toBeDisabled({ timeout: 3000 });
      await expect(current).toBeDisabled();
      await expect(current).toHaveAttribute('aria-pressed', 'true');
      await expect(modal.getByRole('button', { name: 'إغلاق', exact: true })).toBeDisabled();
      await expect(name).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(modal).toBeVisible();
      await expect(modal.getByRole('button', { name: mode === 'file' ? 'جارٍ رفع الملف…' : 'جارٍ الإضافة…', exact: true })).toBeDisabled();

      releaseRequest();
      await expect(modal.getByRole('alert')).toBeVisible();
      await expect(other).toBeEnabled();
      await expect(modal.getByRole('button', { name: 'إعادة المحاولة' })).toBeEnabled();
      await expect(name).toHaveValue('مادة تجريبية');
      if (mode === 'file') await expect(modal.getByText('fixture.pdf', { exact: true })).toBeVisible();
      else await expect(link).toHaveValue('https://example.invalid/fixture.pdf');
      expect(requests).toEqual([mode]);

      const retrySettled = page.waitForResponse((response) =>
        response.request().method() === 'POST' && response.status() === 400
        && new URL(response.url()).pathname.endsWith(mode === 'file' ? '/materials/file' : '/materials'));
      await modal.getByRole('button', { name: 'إعادة المحاولة' }).click();
      await retrySettled;
      await expect(modal.getByRole('alert')).toBeVisible();
      await expect(name).toHaveValue('مادة تجريبية');
      expect(requests).toEqual([mode, mode]);
    } finally {
      releaseRequest();
    }
  });
}
