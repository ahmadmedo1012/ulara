import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

test.describe('quality operations', () => {
  test.use({ e2eRole: 'QUALITY', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('the read-only dashboard puts real alerts ahead of metrics', async ({ page }) => {
    await page.goto(ROUTES.qualityDashboard);
    const home = page.locator('.qlt-dashboard');
    const metrics = home.getByRole('heading', { name: 'المؤشرات الأساسية' });
    await expect(metrics).toBeVisible();
    const alerts = home.getByRole('heading', { name: 'تنبيهات الجودة' });
    expect((await alerts.boundingBox())!.y).toBeLessThan((await metrics.boundingBox())!.y);
    await expect(home.getByRole('link', { name: 'تقارير الجودة' })).toHaveAttribute('href', ROUTES.qualityReports);
    await expect(home.getByText('قراءة فقط', { exact: true })).toBeVisible();
  });
});

test.describe('owner operations', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('operators can reach monitoring and governance before demographics', async ({ page }) => {
    await page.goto(ROUTES.ownerDashboard);
    const tools = page.getByRole('navigation', { name: 'عمليات المنصّة' });
    await expect(tools.getByRole('link', { name: 'المراقبة الحيّة' })).toHaveAttribute('href', ROUTES.ownerRealtime);
    await expect(tools.getByRole('link', { name: 'التنبيهات التشغيليّة' })).toHaveAttribute('href', ROUTES.ownerAlerts);
    const grid = page.locator('.owner-operations-grid');
    const health = grid.getByText('الحالة التشغيليّة', { exact: true });
    const users = grid.getByText('توزيع المستخدمين', { exact: true });
    await expect(health).toBeVisible();
    expect((await health.boundingBox())!.y).toBeLessThan((await users.boundingBox())!.y);
  });
});
