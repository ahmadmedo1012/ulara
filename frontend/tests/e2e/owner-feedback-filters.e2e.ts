import type { Locator } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { CLIENT_ERRORS_PAGE, FEEDBACK_PAGE } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

async function expectPressedPaint(group: Locator, label: string) {
  const pressed = group.getByRole('button', { name: label, exact: true, pressed: true });
  const idle = group.getByRole('button', { pressed: false }).first();
  await expect(pressed).toBeVisible();
  await expect(group.getByRole('button', { pressed: true })).toHaveCount(1);
  const background = () => pressed.evaluate((el) => getComputedStyle(el).backgroundColor);
  const idleBackground = await idle.evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect.poll(background).not.toBe(idleBackground);
}

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`مرشّحات صندوق التغذية الراجعة · ${themeSeed}`, () => {
    test.use({ e2eRole: 'OWNER', themeSeed, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

    test('تمييز المرشّح يطابق استعلام كلّ صندوق', async ({ page }) => {
      const reportQueries: string[] = [];
      const errorQueries: string[] = [];
      const reportNote = FEEDBACK_PAGE.data[1]!.note;
      const crash = CLIENT_ERRORS_PAGE.data[0]!;
      const reviewed = { ...crash, id: 'reviewed-error', message: 'خطأ واجهة تمت مراجعته', reviewedAt: crash.createdAt };
      await installStatefulApi(page, [
        {
          method: 'GET', pattern: '**/api/v1/feedback?*',
          fulfill: async ({ route, url }) => {
            const status = url.searchParams.get('status') ?? '';
            const pageNumber = Number(url.searchParams.get('page'));
            reportQueries.push(`${status}@${pageNumber}`);
            const data = FEEDBACK_PAGE.data.filter((row) => !status || row.status === status);
            await route.fulfill({ json: { data, meta: { total: data.length, totalPages: 1, page: pageNumber } } });
          },
        },
        {
          method: 'GET', pattern: '**/api/v1/client-errors?*',
          fulfill: async ({ route, url }) => {
            const status = url.searchParams.get('reviewed');
            const pageNumber = Number(url.searchParams.get('page'));
            errorQueries.push(`${status}@${pageNumber}`);
            const data = status === 'yes' ? [reviewed] : status === 'no' ? [crash] : [crash, reviewed];
            await route.fulfill({ json: { data, meta: { total: data.length, totalPages: 1, page: pageNumber, unreviewed: 1 } } });
          },
        },
      ]);
      await page.goto('/owner/feedback');
      const reports = page.getByRole('group', { name: 'تصفية التقارير بحسب الحالة' });
      const errors = page.getByRole('group', { name: 'تصفية أخطاء الجوّال بحسب المراجعة' });
      await expectPressedPaint(reports, 'الكل');
      await expect(page.getByText('التقارير الواردة', { exact: true })).toBeVisible();
      await expectPressedPaint(errors, 'الجديدة');
      const firstReport = page.locator('article.fb-row').first();
      await expect(firstReport).toHaveCSS('display', 'grid');
      await expect(firstReport.locator('.fb-row-head')).toHaveCSS('display', 'flex');
      await expect(page.getByText(FEEDBACK_PAGE.data[0]!.note)).toBeVisible();

      const triage = reports.getByRole('button', { name: 'قيد المراجعة', exact: true });
      await triage.press('Space');
      await expect(triage).toBeFocused();
      await triage.evaluate((el) => (el as HTMLElement).blur());
      await expectPressedPaint(reports, 'قيد المراجعة');
      await expect(page.getByText(reportNote)).toBeVisible();
      await expect(page.getByText(FEEDBACK_PAGE.data[0]!.note)).toHaveCount(0);
      expect(reportQueries).toContain('triage@1');
      await expect(page.getByText('تقارير الحالة المختارة', { exact: true })).toBeVisible();

      await errors.getByRole('button', { name: 'المُراجَعة', exact: true }).click();
      await expectPressedPaint(errors, 'المُراجَعة');
      await expect(page.getByText(reviewed.message)).toBeVisible();
      await expect(page.getByText(crash.message)).toHaveCount(0);
      expect(errorQueries).toContain('yes@1');
      await expectPressedPaint(reports, 'قيد المراجعة');

      const targets = await page.locator('.fb-filter-group button').evaluateAll((els) => els.map((el) => {
        const { width, height, left, right } = el.getBoundingClientRect();
        return { width, height, left, right };
      }));
      expect(targets).toHaveLength(8);
      for (const target of targets) {
        expect(target.width).toBeGreaterThanOrEqual(44);
        expect(target.height).toBeGreaterThanOrEqual(44);
        expect(target.left).toBeGreaterThanOrEqual(0);
        expect(target.right).toBeLessThanOrEqual(390);
      }
    });
  });
}
