import { test, expect } from './fixtures/e2e';
import { OWNER_ACTIVITY } from './fixtures/api-fixtures';

test.use({ e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce' });

for (const width of [320, 360, 390, 1440]) {
  test(`owner ledger keeps timestamp and diagnostics readable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
    await page.goto('/owner/activity');
    const row = page.locator('.owner-timeline-item').first();
    const event = OWNER_ACTIVITY.data[0]!;
    await expect(row.locator('time')).toHaveAttribute('datetime', event.createdAt);
    await expect(row.locator('.owner-timeline-meta')).toContainText(event.user.email);
    await expect(row.locator('.owner-timeline-meta')).toContainText(event.resourceId);
    const toggle = row.getByRole('button', { name: 'عرض التفاصيل' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'إخفاء التفاصيل' })).toHaveAttribute('aria-expanded', 'true');
    const preview = row.locator('.owner-meta-preview');
    await expect(preview).toHaveText(JSON.stringify(event.metadata, null, 2));
    const geometry = await row.evaluate((el) => {
      const body = el.querySelector('.owner-timeline-body')!.getBoundingClientRect();
      const time = el.querySelector('time')!.getBoundingClientRect();
      const preview = el.querySelector('.owner-meta-preview')!;
      return { body: { left: body.left, top: body.top, width: body.width }, time: { left: time.left, right: time.right, bottom: time.bottom }, diagnosisOverflow: preview.scrollWidth - preview.clientWidth };
    });
    expect(geometry.diagnosisOverflow).toBe(0);
    if (width < 500) {
      expect(geometry.body.width).toBeGreaterThan(160);
      expect(geometry.time.bottom).toBeLessThanOrEqual(geometry.body.top);
    } else {
      expect(geometry.time.right).toBeLessThan(geometry.body.left);
    }
  });
}
