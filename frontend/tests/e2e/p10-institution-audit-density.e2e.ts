import { ROUTES } from '../../src/lib/routes';
import { ADMIN_USER } from './fixtures/api-fixtures';
import { test, expect } from './fixtures/e2e';
import { authStorageJson, installMockApi } from './fixtures/mock-transport';

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`audit register at phone widths, ${themeSeed}`, () => {
    test.use({ e2eRole: 'ADMIN', themeSeed, reducedMotion: 'reduce' });

    test('keeps the exact-action help and evidence readable without changing the filter', async ({ page, context }) => {
      await context.addInitScript((auth) => localStorage.setItem('ula-auth', auth), authStorageJson(ADMIN_USER, 'e2e-audit', true));
      await installMockApi(page, { sessionUser: ADMIN_USER, selectedInstitution: true });
      await page.setViewportSize({ width: 320, height: 844 });
      await page.goto(ROUTES.institutionAudit);
      await expect(page.locator('html')).toHaveAttribute('data-theme', themeSeed);
      const search = page.getByRole('searchbox', { name: 'بحث', exact: true });
      const action = page.getByRole('textbox', { name: 'تصفية بالإجراء (مطابقة تامّة)', exact: true });
      const fieldLabel = page.getByText('تصفية بالإجراء (مطابقة تامّة)', { exact: true });
      const table = page.getByRole('table', { name: 'سجل التدقيق المؤسسي' });
      const evidence = table.getByText('CouncilDocument · doc_e2e_2', { exact: true });
      const longAction = table.getByText('governance.document.upload', { exact: true });
      await expect(evidence).toBeVisible();
      expect(await longAction.textContent()).toBe('governance.document.upload');
      await expect(table.locator('tbody tr')).toHaveCount(3);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      for (const width of [320, 360, 390, 1440]) {
        await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
        await expect(fieldLabel).toBeVisible();
        await expect(action).toHaveAttribute('placeholder', 'council.document.create');
        await expect(action).toHaveCSS('direction', 'ltr');
        for (const identifier of [evidence, longAction]) {
          await expect.poll(() => identifier.evaluate((el) => {
            const cell = el.closest('td')!.getBoundingClientRect();
            const host = el.parentElement!.getBoundingClientRect();
            const ink = document.createRange();
            ink.selectNodeContents(el);
            const lines = [...ink.getClientRects()].filter((line) => line.width > 0);
            return lines.length > 0 && lines.every((line) => (
              line.left >= Math.max(cell.left, host.left) - 1 && line.right <= Math.min(cell.right, host.right) + 1
            ));
          })).toBe(true);
        }
        if (width === 320) {
          await expect.poll(() => longAction.evaluate((el) => {
            const ink = document.createRange();
            ink.selectNodeContents(el);
            return new Set([...ink.getClientRects()].filter((line) => line.width > 0).map((line) => line.top)).size;
          })).toBeGreaterThan(1);
        }
        await expect.poll(() => page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }

      await page.setViewportSize({ width: 320, height: 844 });
      await search.focus();
      await page.keyboard.press('Tab');
      await expect(action).toBeFocused();
      const request = page.waitForRequest((req) => {
        const url = new URL(req.url());
        return url.pathname.endsWith('/institutional/audit-logs') && url.searchParams.get('action') === 'governance.document.upload';
      });
      await action.fill(' governance.document.upload ');
      expect(new URL((await request).url()).searchParams.get('page')).toBe('1');
      await expect(action).toHaveValue('governance.document.upload');
      await expect(fieldLabel).toBeVisible();
      await page.keyboard.press('Tab');
      const clear = page.getByRole('button', { name: 'مسح التصفية' });
      await expect(clear).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(action).toHaveValue('');
      await expect(clear).toHaveCount(0);
      await expect(table.getByText('— النظام —', { exact: true })).toBeVisible();
    });
  });
}
