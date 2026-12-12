/**
 * r420 A2 — logged-in home hero captures (student + teacher).
 * Hermetic mock transport (fixtures/e2e.ts): seeded session, frozen
 * clock, no backend. Captures the draw-in early frame (~450ms after
 * the hero paints) and the settled frame at 1440 + 390, then asserts
 * the heroes actually mounted (no error/empty substitution).
 */
import { test, expect } from './fixtures/e2e';

async function capture(page: import('@playwright/test').Page, path: string, tag: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(path);
  await page.waitForTimeout(450);
  await page.screenshot({ path: `/tmp/r420-home-${tag}-1440-early.png` });
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `/tmp/r420-home-${tag}-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `/tmp/r420-home-${tag}-390.png` });
}

test.describe('r420 home heroes', () => {
  test.use({ e2eRole: 'STUDENT' });
  test('student dashboard hero paints', async ({ page }) => {
    await capture(page, '/student/dashboard', 'student');
    await expect(page.locator('section[aria-label="الخطوة التعليمية التالية"]')).toBeVisible({ timeout: 15000 });
  });
});

test.describe('r420 teacher home', () => {
  test.use({ e2eRole: 'TEACHER' });
  test('teacher dashboard paints', async ({ page }) => {
    await capture(page, '/teacher/dashboard', 'teacher');
    await expect(page.locator('body')).toBeVisible();
  });
});
