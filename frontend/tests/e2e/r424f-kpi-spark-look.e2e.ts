/* r424-F3 VISUAL LOOK — the KPI sparkline paint on the faculties
 * directory band at 1440 + 390 (light). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'ADMIN', themeSeed: 'light' });

for (const viewport of [{ width: 1440, height: 800 }, { width: 390, height: 844 }]) {
  test(`kpi spark look — faculties band at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/admin/faculties');
    const band = page.getByRole('region', { name: 'ملخّص الهيكل الأكاديمي' }).getByRole('group', { name: 'مؤشرات' });
    const cards = band.locator('.sg-kpi');
    await expect(cards).toHaveCount(4);
    for (const [label, value] of [['الكلّيّات', '2'], ['الأقسام', '3'], ['إجمالي الطلاب', '730'], ['هيئة التدريس', '47']] as const) {
      const card = cards.filter({ has: page.getByText(label, { exact: true }) });
      await expect(card.locator('.sg-kpi-value')).toHaveText(value);
    }
    await page.screenshot({ path: `${SHOTS}/admin-faculties-${viewport.width}.png` });

    // The directory now leads this surface. Scroll to the real summary
    // instead of clipping a viewport screenshot at an off-screen rectangle.
    await band.scrollIntoViewIfNeeded();
    await expect(band).toBeInViewport({ ratio: 1 });
    const artwork = band.getByRole('img');
    await expect(artwork).toHaveCount(2);
    for (const name of ['إجمالي الطلاب: 420، 310', 'هيئة التدريس: 28، 19']) {
      const spark = band.getByRole('img', { name, exact: true });
      await expect(spark).toBeVisible();
      const bars = spark.locator('i');
      await expect(bars).toHaveCount(2);
      for (const bar of await bars.all()) await expect(bar).toBeVisible();
    }
    await band.screenshot({ path: `${SHOTS}/kpi-band-${viewport.width}.png`, animations: 'disabled' });
  });
}
