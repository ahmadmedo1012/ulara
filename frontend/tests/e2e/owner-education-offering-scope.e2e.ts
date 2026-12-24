import { test, expect } from './fixtures/e2e';
import { OWNER_EDUCATION } from './fixtures/api-fixtures';

for (const width of [390, 768, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({
      e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
      apiOverrides: [{ method: 'GET', path: '/owner/education', json: { data: {
        ...OWNER_EDUCATION,
        totals: { totalCourses: 3, totalOfferings: 8, teachers: 4, avgEnrolment: 10 },
        workloadBuckets: { idle: 1, one: 1, two: 0, three: 1, fourPlus: 1 },
      } } }],
    });

    test('education census and workload describe offerings across terms', async ({ page }, testInfo) => {
      await page.goto('/owner/education');
      const offerings = page.locator('.sg-kpi').filter({ hasText: 'OFFERINGS' });
      await expect(offerings.locator('.sg-kpi-value')).toHaveText('8');
      const meters = page.locator('.owner-workload');
      await expect(meters.getByRole('progressbar')).toHaveCount(5);
      await expect(meters.getByRole('progressbar').first()).toHaveAttribute('aria-valuenow', '25');
      await offerings.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`owner-education-offering-census-${width}.png`) });
      await meters.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`owner-education-workload-${width}.png`) });
      await expect.soft(offerings).toContainText('إجمالي الشُّعَب الدراسيّة', { timeout: 3000 });
      await expect.soft(meters.getByRole('progressbar').first()).toHaveAccessibleName('نسبة الأساتذة دون شُعَب مسندة', { timeout: 3000 });
      await expect(page.getByText('عبر جميع الفصول', { exact: true })).toBeVisible({ timeout: 3000 });
    });
  });
}
