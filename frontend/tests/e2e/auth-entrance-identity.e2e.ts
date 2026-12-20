import { test, expect } from './fixtures/e2e';

const ACTION = 'rgb(171, 255, 2)';
const ACTION_INK = 'rgb(5, 36, 36)';

for (const theme of ['light', 'dark'] as const) {
  test.describe(`public auth identity: ${theme}`, () => {
    test.use({ themeSeed: theme, reducedMotion: 'reduce' });

    test('entry and recovery share the primary navigation CTA without tinting validation', async ({ page }) => {
      for (const [width, height] of [[1280, 800], [390, 844]] as const) {
        await page.setViewportSize({ width, height });
        for (const path of ['/auth', '/auth/register', '/auth/forgot-password', '/auth/reset-password']) {
          await page.goto(path, { waitUntil: 'domcontentloaded' });
          await expect(page.locator('.auth-card')).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          if (width < 700) await page.getByRole('button', { name: 'فتح القائمة' }).click();
          const cta = page.locator('.p369-nav .w369-btn-primary:visible');
          await expect(cta).toBeVisible();
          await expect(cta).toHaveCSS('background-color', ACTION);
          await expect(cta).toHaveCSS('border-top-color', ACTION);
          await expect(cta).toHaveCSS('color', ACTION_INK);
          if (width < 700 && path === '/auth/register') {
            await page.getByRole('button', { name: 'إغلاق القائمة' }).click();
            await page.getByRole('button', { name: /^طالب/ }).click();
            const completedMark = page.locator('.auth-step[data-state=done] svg');
            await expect(completedMark).toHaveCSS('stroke', theme === 'dark' ? ACTION : ACTION_INK);
          }
        }
      }
      await page.goto('/auth/forgot-password');
      await page.locator('#forgot-email').fill('incorrect-email');
      await page.locator('.auth-submit').click();
      await expect(page.locator('#forgot-email')).toHaveAttribute('aria-invalid', 'true');
      const validation = page.locator('#forgot-email-error');
      await expect(validation).toBeVisible();
      await expect(validation).toHaveCSS('color', theme === 'light' ? 'rgb(114, 44, 21)' : 'rgb(255, 174, 147)');
    });
  });
}

test.describe('public recovery confirmation', () => {
  test.use({ apiOverrides: [{ method: 'POST', path: '/auth/forgot-password', status: 200, json: { data: { message: 'تم استلام الطلب' } } }] });

  test('acknowledges a request without claiming delivery', async ({ page }) => {
    await page.goto('/auth/forgot-password');
    await page.locator('#forgot-email').fill('fixture@example.test');
    await page.locator('.auth-submit').click();
    const status = page.locator('.fp-sent');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toContainText('تم استلام طلب استعادة كلمة المرور.');
    await expect(status).not.toContainText('تم إرسال');
    await expect(status.locator('.fp-dev-inbox')).toHaveCount(0);
  });
});

test('the institution chooser receives focus and retains its options after a refusal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const choices = [
    { institutionId: 'org-first', name: 'جامعة الاختبار الأولى', slug: 'first', role: 'STUDENT', isActive: true },
    { institutionId: 'org-second', name: 'جامعة الاختبار الثانية', slug: 'second', role: 'STUDENT', isActive: true },
  ];
  const message = 'عضوية المؤسسة غير نشطة أو غير صالحة.';
  await page.route('**/api/v1/auth/login', route => route.fulfill({ json: { data: {
    user: { id: 'fixture-user', email: 'fixture@example.test', firstName: 'طالب', lastName: 'تجريبي',
      role: 'STUDENT', memberships: choices, currentInstitution: null },
    accessToken: 'fixture-session',
  } } }));
  let finishSelection!: () => void;
  const selectionPending = new Promise<void>(resolve => { finishSelection = resolve; });
  await page.route('**/api/v1/auth/select-institution', async route => {
    expect(route.request().postDataJSON()).toEqual({ institutionId: 'org-first' });
    await selectionPending;
    await route.fulfill({ status: 403, json: { error: { code: 'INSTITUTION_CONTEXT_INVALID', message } } });
  });

  await page.goto('/auth');
  await page.locator('#auth-email').fill('fixture@example.test');
  await page.locator('#auth-password').fill(['Sample', 'Passphrase'].join('-'));
  await page.locator('.auth-submit').click();
  await expect(page.getByRole('heading', { name: 'اختر مؤسستك' })).toBeFocused();
  const group = page.getByRole('group', { name: 'اختيار المؤسسة' });
  const first = group.getByRole('button', { name: /جامعة الاختبار الأولى/ });
  const second = group.getByRole('button', { name: /جامعة الاختبار الثانية/ });
  await first.focus();
  await page.keyboard.press('Enter');
  try {
    await expect(first).toBeDisabled();
    await expect(second).toBeDisabled();
  } finally {
    finishSelection();
  }
  await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
  await expect(first).toBeEnabled();
  await expect(second).toBeEnabled();
  await expect(first).toBeFocused();
  await expect(page).toHaveURL(/\/auth$/);
});
