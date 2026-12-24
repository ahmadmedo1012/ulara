import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulOk } from './fixtures/mock-transport';
import { INSTITUTION_WIRE_TREE } from './fixtures/institutional-fixtures';

const { unit } = INSTITUTION_WIRE_TREE[0]!;

for (const width of [390, 1440]) {
  test.describe(`organizational unit detail at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('shows a selected unit load failure and recovers it without reloading the directory', async ({ page }, testInfo) => {
      let recover = false;
      let detailReads = 0;
      let release!: () => void;
      const pending = new Promise<void>((resolve) => { release = resolve; });
      const treeReads: string[] = [];
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.endsWith('/institutional/org-units/tree')) treeReads.push('tree');
      });
      await installStatefulApi(page, [{ pattern: `**/api/v1/institutional/org-units/${unit.id}`, method: 'GET', fulfill: async ({ route }) => {
        detailReads++;
        await pending;
        if (!recover) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'ملف الوحدة غير متاح مؤقتًا');
        return statefulOk(route, { unit: { ...unit, createdAt: '2026-12-01T00:00:00Z' }, ancestors: [] });
      } }]);
      await page.goto(`/institution/organization?unit=${unit.id}`);
      let unitWasLoading = false;
      try {
        await expect(page.getByRole('heading', { name: 'الهيكل التنظيمي', exact: true })).toBeVisible();
        await expect.poll(() => detailReads).toBeGreaterThan(0);
        await expect(page.getByRole('button').filter({ hasText: unit.nameAr }).first()).toBeVisible();
        const unitFile = page.locator('section').filter({ has: page.getByRole('heading', { name: 'ملف الوحدة المحددة', exact: true }) }).last();
        unitWasLoading = await unitFile.locator('[aria-busy="true"]').isVisible();
        if (unitWasLoading) await unitFile.screenshot({ path: testInfo.outputPath('selected-unit-loading.png'), animations: 'disabled' });
      } finally { release(); }
      const treeBefore = treeReads.length;
      await page.screenshot({ path: testInfo.outputPath('selected-unit-before-retry.png'), fullPage: true, animations: 'disabled' });
      const failed = page.getByRole('alert').filter({ hasText: 'ملف الوحدة غير متاح مؤقتًا' });
      await expect(failed).toBeVisible({ timeout: 7000 });
      expect(unitWasLoading).toBe(true);
      await failed.screenshot({ path: testInfo.outputPath('selected-unit-error.png'), animations: 'disabled' });
      recover = true;
      const prior = detailReads;
      await failed.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      await expect(page.getByRole('heading', { name: unit.nameAr, exact: true })).toBeVisible();
      await expect(failed).toHaveCount(0);
      expect(detailReads).toBeGreaterThan(prior);
      expect(treeReads).toHaveLength(treeBefore);
      const selected = page.locator('section').filter({ has: page.getByRole('heading', { name: unit.nameAr, exact: true }) }).last();
      await selected.screenshot({ path: testInfo.outputPath('selected-unit-recovered.png'), animations: 'disabled' });
    });
  });
}
