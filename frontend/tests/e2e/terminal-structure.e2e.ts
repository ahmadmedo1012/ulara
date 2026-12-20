import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'ADMIN', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('the faculty directory filters by a real department and reveals its parent', async ({ page }) => {
  await page.goto(ROUTES.adminFaculties);
  const search = page.getByRole('searchbox', { name: 'البحث في الكلّيّات' });
  await search.fill('علوم الحاسوب');
  const records = page.locator('.admin-faculty-card');
  await expect(records).toHaveCount(1);
  const engineering = records.getByRole('button', { name: /كلية الهندسة/ });
  await expect(engineering).toHaveAttribute('aria-expanded', 'false');
  await engineering.press('Enter');
  await expect(engineering).toHaveAttribute('aria-expanded', 'true');
  await expect(records.getByText('قسم علوم الحاسوب', { exact: true })).toBeVisible();
  await expect(records.getByRole('button', { name: 'إضافة قسم' })).toBeEnabled();
});
