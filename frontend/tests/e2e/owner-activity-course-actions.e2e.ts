import { test, expect } from './fixtures/e2e';
import { OWNER_ACTIVITY } from './fixtures/api-fixtures';

const courseActions = [
  { action: 'COURSE_CREATED', title: 'إنشاء مقرّر', resourceId: 'course_create_a' },
  { action: 'COURSE_UPDATED', title: 'تحديث مقرّر', resourceId: 'course_update_a' },
  { action: 'COURSE_DELETED', title: 'حذف مقرّر', resourceId: 'course_delete_a' },
] as const;

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 } });

    test('the Owner Content tab includes course writes with readable action names', async ({ page }, testInfo) => {
      const actor = OWNER_ACTIVITY.data[0]!;
      const courseRows = courseActions.map(({ action, resourceId }, index) => ({
        ...actor, id: `owner_course_audit_${index}`, action, resourceId, resourceType: 'Course', metadata: null,
      }));
      const legacyCourse = { ...actor, id: 'legacy_course_audit', action: 'course.created', resourceId: 'course_legacy', resourceType: 'Course' };
      const systemRow = OWNER_ACTIVITY.data.find(({ action }) => action === 'FEATURE_FLAG_TOGGLED')!;
      const data = [...courseRows, legacyCourse, systemRow];
      await page.route((url) => url.pathname === '/api/v1/owner/activity', (route) => route.fulfill({
        json: { data, meta: { page: 1, limit: 50, total: data.length, totalPages: 1 } },
      }));
      await page.goto('/owner/activity');
      const items = page.locator('.owner-timeline-item');
      const content = page.getByRole('tab', { name: 'محتوى', exact: true });
      const system = page.getByRole('tab', { name: 'نظام', exact: true });
      await expect(items).toHaveCount(data.length);
      await system.click();
      await expect(system).toHaveAttribute('aria-selected', 'true');
      await expect(items.filter({ hasText: systemRow.resourceId })).toBeVisible();
      await page.getByRole('tablist').scrollIntoViewIfNeeded();
      const capture = (tab: string) => page.screenshot({
        animations: 'disabled', path: testInfo.outputPath(`owner-activity-${tab}-${width}.png`),
      });
      await capture('system');
      await content.click();
      await expect(content).toHaveAttribute('aria-selected', 'true');
      await capture('content');
      await expect(items).toHaveCount(4, { timeout: 3000 });
      for (const { title, resourceId } of courseActions) {
        const row = items.filter({ has: page.getByTitle(resourceId, { exact: true }) });
        await expect(row.locator('.owner-timeline-title')).toHaveText(title);
        await expect(row.locator('.owner-event-icon')).toHaveClass(/\bblue\b/);
      }
      await expect(items.filter({ hasText: 'course_legacy' }).locator('.owner-timeline-title')).toHaveText('إنشاء مقرّر');
      await system.click();
      await expect(items).toHaveCount(1);
      await expect(items.first()).toContainText(systemRow.resourceId);
    });
  });
}
