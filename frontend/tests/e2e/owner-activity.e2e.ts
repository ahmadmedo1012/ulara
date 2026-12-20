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

// The document never overflowed before this fix: the narrow rail itself
// clipped its final category. Check containment and hit targets directly.
for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`مرشّحات سجلّ النشاط على الهاتف · ${themeSeed}`, () => {
    test.use({ themeSeed, reducedMotion: 'reduce' });

    for (const [width, height] of [[320, 568], [390, 844], [430, 932]] as const) {
      test(`كلّ المرشّحات مرئيّة وقابلة للوصول عند ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto('/owner/activity');
        await expect(page.locator('.owner-timeline-item')).toHaveCount(OWNER_ACTIVITY.data.length);

        const bar = page.getByRole('tablist');
        const tabs = bar.getByRole('tab');
        const first = bar.getByRole('tab', { name: 'الكل' });
        const system = bar.getByRole('tab', { name: 'نظام' });
        await expect(tabs).toHaveText(['الكل', 'تسجيل دخول', 'محتوى', 'أدوار', 'نظام']);
        await bar.scrollIntoViewIfNeeded();

        const geometry = await bar.evaluate((el) => {
          const strip = el.getBoundingClientRect();
          const buttons = [...el.querySelectorAll('[role="tab"]')].map((button) => {
            const { x, y, width, height, right } = button.getBoundingClientRect();
            return { x, y, width, height, right };
          });
          return {
            viewport: [innerWidth, innerHeight],
            documentWidth: document.documentElement.scrollWidth,
            mask: getComputedStyle(el).maskImage,
            strip: { left: strip.left, right: strip.right, overflow: el.scrollWidth - el.clientWidth },
            buttons,
          };
        });
        expect(geometry.viewport).toEqual([width, height]);
        expect(geometry.documentWidth).toBe(width);
        expect(geometry.strip.overflow).toBe(0);
        expect(geometry.mask).toBe('none');
        for (const tab of geometry.buttons) {
          expect(tab.x).toBeGreaterThanOrEqual(geometry.strip.left - 1);
          expect(tab.right).toBeLessThanOrEqual(geometry.strip.right + 1);
          expect(tab.width).toBeGreaterThanOrEqual(44);
          expect(tab.height).toBeGreaterThanOrEqual(44);
        }
        if (width >= 390) expect(new Set(geometry.buttons.map((tab) => tab.y)).size).toBe(1);
        for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 1 });

        await system.click();
        await expect(system).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator('.owner-timeline-item')).toHaveCount(OWNER_ACTIVITY.data.length - 1);

        // RTL: left advances from final back to first, even when wrapped.
        await system.focus();
        await page.keyboard.press('ArrowLeft');
        await expect(first).toBeFocused();
        await expect(first).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('End');
        await expect(system).toBeFocused();
        await expect(system).toHaveAttribute('aria-selected', 'true');
      });
    }
  });
}
