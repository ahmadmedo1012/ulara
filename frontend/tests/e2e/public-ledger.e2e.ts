import { test, expect } from './fixtures/e2e';
import { LIVE_CAPABILITIES, VISION_STATUS } from '../../src/data/landing-ledger';

test.describe('public capability ledger', () => {
  test('the opening shows the real ledger and keeps the Campus handoff', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/capabilities');

    const ledger = page.locator('#cap-live');
    const capabilities = ledger.locator('.p369-cap-text');
    await expect(capabilities.first()).toBeInViewport();
    await expect(capabilities).toHaveText([...LIVE_CAPABILITIES]);
    const action = page.getByRole('link', { name: 'بيئة العمل الرقمية: لقطات من المنصّة' });
    await action.focus();
    await expect(action).toBeFocused();
    await action.press('Enter');
    await expect(page).toHaveURL(/\/campus$/);
    await expect(page.locator('[data-public-presentation="terminal-showcase"]')).toBeVisible();
  });

  test('narrow status descriptions have a full line instead of competing with their labels', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/capabilities');
    const statuses = page.locator('#cap-next .p369-status-row');
    await expect(statuses).toHaveCount(VISION_STATUS.length);
    for (const [i, status] of VISION_STATUS.entries()) {
      const card = statuses.nth(i);
      const name = card.locator('.p369-status-k');
      const description = card.locator('.p369-status-v');
      const badge = card.locator('.p369-status-tag');
      await expect(name).toHaveText(status.k);
      await expect(description).toHaveText(status.v);
      await expect(badge).toHaveText(status.live ? 'يعمل الآن' : 'تجريبي/قيد التطوير');
      const box = await card.boundingBox();
      const textBox = await description.boundingBox();
      const nameBox = await name.boundingBox();
      expect(textBox!.width).toBeGreaterThan(box!.width * 0.8);
      expect(textBox!.y).toBeGreaterThanOrEqual(nameBox!.y + nameBox!.height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
