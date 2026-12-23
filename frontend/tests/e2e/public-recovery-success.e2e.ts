import { expect, test } from './fixtures/e2e';

const NEW_PASSWORD = ['Local-Recovery', 'Compass-58!'].join('-');

test.use({
  viewport: { width: 390, height: 844 },
  reducedMotion: 'reduce',
  apiOverrides: [{ method: 'POST', path: '/auth/reset-password', json: { data: { ok: true } } }],
});

test('reset confirmation is visible and focused before returning to sign-in', async ({ page }) => {
  await page.goto(`/auth/reset-password?token=${'a'.repeat(43)}`);
  await page.locator('#reset-password').fill(NEW_PASSWORD);
  await page.locator('#reset-confirm').fill(NEW_PASSWORD);
  const submit = page.getByRole('button', { name: 'حفظ كلمة المرور الجديدة', exact: true });
  await submit.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await submit.click();

  const confirmation = page.getByRole('heading', { level: 1, name: 'تمّ تغيير كلمة المرور' });
  await expect(confirmation).toBeFocused();
  await expect(confirmation).toBeInViewport({ ratio: 1 });
  const clearOfStickyHeader = await confirmation.evaluate((heading) => {
    const header = document.querySelector('header');
    return !!header && heading.getBoundingClientRect().top >= header.getBoundingClientRect().bottom;
  });
  expect(clearOfStickyHeader).toBe(true);
  await expect(page).toHaveURL(/\/auth$/);
});
