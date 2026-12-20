import { test, expect } from './fixtures/e2e';

test.describe('public registration entrance', () => {
  test('the two roles and eligibility note are in the short desktop opening', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/auth/register');
    const roles = page.getByRole('group', { name: 'نوع الحساب' });
    await expect(roles.getByRole('button')).toHaveCount(2);
    await expect(roles).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.role-invitation-note')).toBeInViewport({ ratio: 1 });
    const card = await page.locator('.auth-card').boundingBox();
    const art = await page.locator('.auth-campus-atlas').boundingBox();
    expect(Math.abs(card!.y - art!.y)).toBeLessThan(3);
    await expect(page.locator('.auth-atlas-buildings')).not.toHaveCSS('stroke', 'none');
    await expect(roles.getByRole('button').first()).toHaveCSS('animation-name', 'none');
  });

  test('the narrow reduced-motion chooser preserves both role steps and focus', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/auth/register');
    const roles = page.getByRole('group', { name: 'نوع الحساب' });
    await expect(roles).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.role-invitation-note')).toBeInViewport({ ratio: 1 });
    const student = roles.getByRole('button', { name: /^طالب/ });
    await student.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'تسجيل طالب جديد' })).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'كود الدعوة (اختياري)' })).toBeAttached();
    await expect(page.getByLabel('القسم', { exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'تغيير نوع الحساب' }).press('Enter');
    await expect(page.getByRole('heading', { name: 'من أنت؟' })).toBeFocused();
    const teacher = roles.getByRole('button', { name: /^عضو هيئة تدريس/ });
    await teacher.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'تسجيل عضو هيئة تدريس' })).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'كود الدعوة (اختياري)' })).toHaveCount(0);
    await expect(page.getByLabel('القسم', { exact: true })).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
