/**
 * owner-activity.e2e.ts — the owner's audit log (r380).
 *
 * Loads the feed, shows the real server total, and each filter tab
 * narrows the timeline honestly (roles → only the role change, an
 * empty tab → the honest empty state, never a stale list).
 */
import { test, expect } from './fixtures/e2e';
import { OWNER_ACTIVITY } from './fixtures/api-fixtures';

test.use({ e2eRole: 'OWNER' });

test.describe('سجلّ نشاط المالك', () => {
  test('يعرض الأحداث والإجمالي الحقيقي ثم يضيّق بالتبويبات', async ({ page }) => {
    await page.goto('/owner/activity');
    await expect(page.getByRole('heading', { name: 'سجل النشاط والمراقبة' })).toBeVisible();

    const items = page.locator('.owner-timeline-item');
    await expect(items).toHaveCount(OWNER_ACTIVITY.data.length);
    await expect(page.getByText(String(OWNER_ACTIVITY.meta.total)).first()).toBeVisible();

    /* content tab: only ENROLLMENT_WAVE_OPENED classifies as content */
    await page.getByRole('tab', { name: 'محتوى' }).click();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('term_e2e_2026s');

    /* system tab: the other seven fixture rows */
    await page.getByRole('tab', { name: 'نظام' }).click();
    await expect(items).toHaveCount(OWNER_ACTIVITY.data.length - 1);

    /* roles tab: the fixture page has no ROLE_/STATUS_ row → honest empty */
    await page.getByRole('tab', { name: 'أدوار' }).click();
    await expect(items).toHaveCount(0);
    await expect(page.getByText('لا أحداث في هذا التبويب')).toBeVisible();

    /* back to all: the full list returns */
    await page.getByRole('tab', { name: 'الكل' }).click();
    await expect(items).toHaveCount(OWNER_ACTIVITY.data.length);
  });
});
