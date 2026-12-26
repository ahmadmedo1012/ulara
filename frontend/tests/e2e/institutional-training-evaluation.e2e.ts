import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const decimalPlacement = {
  id: 'placement-a', institutionId: 'inst_ulara_demo', programEnrollmentId: null,
  learnerProfileId: 'learner-a', studentProfileId: null,
  learnerProfile: { id: 'learner-a', learnerNumber: 'TR-100', fullNameAr: 'منى سالم', category: 'TRAINEE' },
  hostOrgUnitId: 'unit-a', hostOrgUnit: { id: 'unit-a', nameAr: 'معمل الشبكات', type: 'LABORATORY' },
  externalHost: null, supervisorPersonId: null, supervisorPerson: null, programEnrollment: null,
  startsAt: '2026-11-20T00:00:00.000Z', endsAt: null, status: 'ACTIVE',
  evaluationSummary: 'تقييم محفوظ', evaluationScore: '87.5',
};
const zeroPlacement = {
  ...decimalPlacement, id: 'placement-b', learnerProfileId: 'learner-b',
  learnerProfile: { id: 'learner-b', learnerNumber: 'TR-101', fullNameAr: 'ليلى عمر', category: 'TRAINEE' },
  hostOrgUnitId: null, hostOrgUnit: null, externalHost: 'مركز التدريب الخارجي',
  evaluationSummary: 'تقييم ثانٍ محفوظ', evaluationScore: '0', status: 'COMPLETED',
};

type EvaluationPatch = { evaluationScore?: number; evaluationSummary?: string; status?: string };

for (const width of [390, 1440]) {
  test.describe(`institutional training at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('renders placements and keeps a rejected evaluation edit available for retry', async ({ page }, testInfo) => {
      const writes: unknown[] = [];
      let placements = [decimalPlacement, zeroPlacement];
      await installStatefulApi(page, [
        { pattern: '**/api/v1/me/permissions', method: 'GET',
          fulfill: ({ route }) => statefulOk(route, { capabilities: ['PROGRAMS_MANAGE'] }) },
        { pattern: '**/api/v1/academic/training-placements?*', method: 'GET',
          fulfill: ({ route }) => statefulJson(route, 200, {
            data: placements, meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
          }) },
        { pattern: '**/api/v1/academic/training-placements/*', method: 'PATCH',
          fulfill: ({ route, url }) => {
            const current = placements.find((p) => url.pathname.endsWith(`/${p.id}`));
            if (!current) return statefulFail(route, 404, 'TEST_NOT_FOUND', 'التدريب غير موجود');
            const update = route.request().postDataJSON() as EvaluationPatch;
            writes.push(update);
            if (writes.length === 1) return statefulFail(route, 409, 'TEST_CONFLICT', 'تعارض في حفظ التقييم');
            const saved = {
              ...current,
              evaluationScore: update.evaluationScore === undefined ? current.evaluationScore : String(update.evaluationScore),
              evaluationSummary: update.evaluationSummary ?? current.evaluationSummary,
              status: update.status ?? current.status,
            };
            placements = placements.map((p) => p.id === current.id ? saved : p);
            return statefulOk(route, saved);
          } },
      ]);

      await page.goto('/institution/training');
      const list = page.getByRole('table', { name: 'قائمة التدريبات العملية' });
      const first = list.getByRole('row').filter({ hasText: 'منى سالم' });
      const second = list.getByRole('row').filter({ hasText: 'ليلى عمر' });
      await expect(first.getByText('معمل الشبكات', { exact: true })).toBeVisible();
      await expect(first.getByText(/87[.٫]5٪/)).toBeVisible();
      await expect(second.getByText('مركز التدريب الخارجي', { exact: true })).toBeVisible();
      await expect(second.getByText(/^0٪$/)).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await list.screenshot({ path: testInfo.outputPath('placement-table.png') });

      await second.getByRole('button', { name: 'تقييم', exact: true }).click();
      const zero = page.getByRole('dialog', { name: 'تقييم التدريب: ليلى عمر' });
      await expect(zero.getByLabel('درجة التقييم')).toHaveValue('0');
      await expect(zero.getByLabel('الحالة')).toHaveValue('COMPLETED');
      await zero.getByRole('button', { name: 'إلغاء' }).click();

      await first.getByRole('button', { name: 'تقييم', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'تقييم التدريب: منى سالم' });
      const score = dialog.getByLabel('درجة التقييم');
      const summary = dialog.getByLabel('خلاصة التقييم');
      await expect(score).toHaveValue('87.5');
      await expect(summary).toHaveValue('تقييم محفوظ');
      await expect(dialog.getByLabel('الحالة')).toHaveValue('ACTIVE');
      await dialog.screenshot({ path: testInfo.outputPath('prefilled-dialog.png') });
      await score.fill('93.5');
      await summary.fill('تقييم جديد');
      await dialog.getByRole('button', { name: 'حفظ التقييم' }).click();
      await expect(dialog.getByRole('alert')).toHaveText('تعارض في حفظ التقييم');
      await expect(score).toHaveValue('93.5');
      await expect(summary).toHaveValue('تقييم جديد');
      await expect(dialog.getByLabel('الحالة')).toHaveValue('ACTIVE');
      await dialog.screenshot({ path: testInfo.outputPath('rejected-save.png') });

      await dialog.getByRole('button', { name: 'حفظ التقييم' }).click();
      await expect(dialog).not.toBeVisible();
      await expect(first.getByText(/93[.٫]5٪/)).toBeVisible();
      expect(writes).toEqual([
        { evaluationScore: 93.5, evaluationSummary: 'تقييم جديد' },
        { evaluationScore: 93.5, evaluationSummary: 'تقييم جديد' },
      ]);

      // A saved score cannot be cleared under the existing wire contract.
      // Block the entire save, even if a different field was also edited.
      await first.getByRole('button', { name: 'تقييم', exact: true }).click();
      const save = dialog.getByRole('button', { name: 'حفظ التقييم' });
      const status = dialog.getByLabel('الحالة');
      await expect(score).toHaveValue('93.5');
      await expect(summary).toBeFocused();
      await score.fill('');
      await save.click();
      await expect(dialog.getByRole('alert')).toHaveText(/لا يمكن حذف درجة محفوظة/);
      await expect(score).toHaveValue('');
      await expect(summary).toHaveValue('تقييم جديد');
      expect(writes).toHaveLength(2);
      await dialog.screenshot({ path: testInfo.outputPath('score-clear-only.png') });
      await status.selectOption('COMPLETED');
      await save.click();
      await expect(dialog.getByRole('alert')).toHaveText(/لا يمكن حذف درجة محفوظة/);
      await expect(score).toHaveValue('');
      await expect(status).toHaveValue('COMPLETED');
      expect(writes).toHaveLength(2);
      await dialog.screenshot({ path: testInfo.outputPath('score-clear-mixed.png') });
      await dialog.getByRole('button', { name: 'إلغاء' }).click();

      // A summary can be cleared. An explicit empty string must reach the
      // API whether or not the caller also changes another field.
      await first.getByRole('button', { name: 'تقييم', exact: true }).click();
      await expect(summary).toHaveValue('تقييم جديد');
      await summary.fill('');
      const placementsReloaded = () => page.waitForResponse((response) =>
        response.request().method() === 'GET'
        && new URL(response.url()).pathname === '/api/v1/academic/training-placements'
        && response.ok());
      await Promise.all([placementsReloaded(), save.click()]);
      await expect(dialog).not.toBeVisible();
      expect(writes[2]).toEqual({ evaluationSummary: '' });
      await first.getByRole('button', { name: 'تقييم', exact: true }).click();
      await expect(summary).toHaveValue('');
      await expect(score).toHaveValue('93.5');
      await expect(status).toHaveValue('ACTIVE');
      await dialog.screenshot({ path: testInfo.outputPath('summary-cleared.png') });
      await dialog.getByRole('button', { name: 'إلغاء' }).click();

      await second.getByRole('button', { name: 'تقييم', exact: true }).click();
      const zeroSummary = zero.getByLabel('خلاصة التقييم');
      const zeroStatus = zero.getByLabel('الحالة');
      await expect(zeroSummary).toHaveValue('تقييم ثانٍ محفوظ');
      await zeroSummary.fill('');
      await zeroStatus.selectOption('ACTIVE');
      await Promise.all([placementsReloaded(), zero.getByRole('button', { name: 'حفظ التقييم' }).click()]);
      await expect(zero).not.toBeVisible();
      await expect(second.getByText('جارٍ', { exact: true })).toBeVisible();
      expect(writes[3]).toEqual({ evaluationSummary: '', status: 'ACTIVE' });
      await second.getByRole('button', { name: 'تقييم', exact: true }).click();
      await expect(zeroSummary).toHaveValue('');
      await expect(zero.getByLabel('درجة التقييم')).toHaveValue('0');
      await expect(zeroStatus).toHaveValue('ACTIVE');
      await zero.screenshot({ path: testInfo.outputPath('summary-cleared-mixed.png') });
    });
  });
}
