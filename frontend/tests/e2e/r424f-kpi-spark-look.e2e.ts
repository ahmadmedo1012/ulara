/* r424-F3 VISUAL LOOK — the KPI sparkline paint on the faculties
 * directory band at 1440 + 390 (light). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'ADMIN' });

test('kpi spark look — faculties band', async ({ page }) => {
  await page.goto('/admin/faculties');
  await expect(page.getByText('إجمالي الطلاب')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/admin-faculties-1440.png` });
  const band = page.locator('.sg-kpis').first();
  const box = await band.boundingBox();
  if (box) {
    await page.screenshot({
      path: `${SHOTS}/kpi-band-1440.png`,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height },
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/admin-faculties-390.png` });
});
