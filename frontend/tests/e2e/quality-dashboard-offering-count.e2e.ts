import { test, expect } from './fixtures/e2e';

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 } });

    test('labels the offering count correctly and keeps the read-only roster drill', async ({ page }, testInfo) => {
      await page.goto('/quality/dashboard');
      await expect(page.getByText('قراءة فقط', { exact: true })).toBeVisible();
      const oldKpi = page.getByRole('link', { name: /مقرّرات نشطة/ });
      await expect(oldKpi).toHaveCount(0, { timeout: 5000 });
      const offerings = page.getByRole('link', { name: /الشُّعَب الدراسية/ });
      // The isolated overview snapshot has 486 offering rows and 342
      // catalog courses. This tile is the former and drills to its roster.
      await expect(offerings.locator('.sg-kpi-value')).toHaveText('486');
      await expect(offerings).toHaveAttribute('href', '/quality/courses');
      await offerings.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`quality-dashboard-offerings-${width}.png`) });
      await offerings.click();
      await expect(page).toHaveURL(/\/quality\/courses$/);
      await expect(page.getByText('مقدمة في الخوارزميات', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('قراءة فقط', { exact: true })).toBeVisible();
    });
  });
}
