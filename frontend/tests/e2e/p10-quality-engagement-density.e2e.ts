import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT } from './fixtures/api-fixtures';

for (const scenario of [
  { name: 'seven measured days', values: [0, 10, 20, 30, 40, 50, 60], estimated: false, avg: '30', peak: '60' },
  { name: 'twelve estimated readings', values: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 960], estimated: true, avg: '135', peak: '960' },
  { name: 'no measurements', values: [], estimated: false, avg: '—', peak: null },
]) {
  test.describe(scenario.name, () => {
    test.use({
      e2eRole: 'QUALITY', themeSeed: 'light', reducedMotion: 'reduce',
      apiOverrides: [{ method: 'GET', path: '/quality/engagement', json: { data: {
        ...QUALITY_ENGAGEMENT, weeklyActive: scenario.values, weeklyActiveEstimated: scenario.estimated,
      } } }],
    });

    test('keeps weekly activity, provenance and exact readings in agreement on a phone', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 844 });
      await page.goto('/quality/engagement');
      const kpi = page.locator('.sg-kpi').filter({ hasText: 'متوسط النشاط الأسبوعي' });
      const chart = page.getByRole('img', { name: /عدد الطلاب النشطين يوميًا دون تكرار/ });
      await expect(kpi.locator('.sg-kpi-value')).toHaveText(scenario.avg);
      if (scenario.peak === null) {
        await expect(kpi).toContainText('لا قياسات');
        await expect(page.getByText('لا بيانات نشاط لهذا الأسبوع.')).toBeVisible();
        await expect(chart).toHaveCount(0);
        await expect(page.getByText('عرض قيم النشاط', { exact: true })).toHaveCount(0);
        return;
      }

      const status = scenario.estimated ? 'يتضمّن تقديرات' : 'مرصود';
      await expect(kpi).toContainText(status);
      await expect(chart).toHaveAccessibleName(new RegExp(status));
      await expect(chart.locator('canvas')).toBeVisible();
      await expect(page.getByText(new RegExp(`الذروة: ${scenario.peak}`))).toBeVisible();
      const disclosure = page.getByText('عرض قيم النشاط', { exact: true });
      await disclosure.focus();
      await page.keyboard.press('Enter');
      const table = page.getByRole('table', { name: new RegExp(status) });
      await expect(table).toBeVisible();
      await expect(table.locator('tbody th')).toHaveText(scenario.values.map((_, i) => String(i + 1)));
      await expect(table.locator('tbody td')).toHaveText(scenario.values.map(String));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    });
  });
}
