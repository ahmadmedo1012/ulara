import type { Page } from '@playwright/test';
import { expect, test } from './fixtures/e2e';
import { VALID_LOGIN } from './fixtures/api-fixtures';

test.use({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

const resumeMessage = 'سجّل الدخول للمتابعة إلى الصفحة التي طلبها.';

async function returnFromRegistration(page: Page) {
  await expect(page).toHaveURL(/\/auth\/register$/);
  await expect(page.getByRole('heading', { name: 'من أنت؟' })).toBeVisible();
  await page.locator('.auth-flowbar').getByRole('link', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page).toHaveURL(/\/auth$/);
}

async function signIn(page: Page) {
  await page.locator('#auth-email').fill(VALID_LOGIN.email);
  await page.locator('#auth-password').fill(VALID_LOGIN.password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
}

test('returning from registration preserves the requested protected destination', async ({ page }) => {
  await page.goto('/vision/ai-predictor');
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByText(resumeMessage, { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'أنشئ حسابك الآن', exact: true }).click();
  await returnFromRegistration(page);
  await expect(page.getByText(resumeMessage, { exact: true })).toBeVisible();
  await signIn(page);
  await expect(page).toHaveURL(/\/vision\/ai-predictor$/);
  await expect(page.getByRole('heading', { level: 1, name: 'AI Predictor' })).toBeVisible();
});

test('plain registration leaves the ordinary sign-in destination unchanged', async ({ page }) => {
  await page.goto('/auth/register');
  await returnFromRegistration(page);
  await expect(page.locator('.auth-form-sub')).toBeVisible();
  await expect(page.getByText(resumeMessage, { exact: true })).toHaveCount(0);
  await signIn(page);
  await expect(page).toHaveURL(/\/student\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'لوحة التحكم' })).toBeVisible();
});

for (const detour of ['direct', 'form-link', 'top-link'] as const) {
  test(`sign-in restores the requested page (${detour})`, async ({ page }) => {
    await page.goto('/vision/ai-predictor');
    await expect(page.getByText(resumeMessage, { exact: true })).toBeVisible();
    if (detour !== 'direct') {
      await page.getByRole('link', { name: 'نسيت كلمة المرور؟', exact: true }).click();
      await expect(page).toHaveURL(/\/auth\/forgot-password$/);
      await page.getByRole('link', {
        name: detour === 'form-link' ? 'عد إلى تسجيل الدخول' : 'العودة إلى تسجيل الدخول',
        exact: true,
      }).click();
      await expect(page.getByText(resumeMessage, { exact: true })).toBeVisible({ timeout: 3_000 });
    }
    await signIn(page);
    await expect(page).toHaveURL(/\/vision\/ai-predictor$/);
    await expect(page.getByRole('heading', { level: 1, name: 'AI Predictor' })).toBeVisible();
  });
}

test('standalone recovery can still return to ordinary sign-in', async ({ page }) => {
  await page.goto('/auth/forgot-password');
  await page.getByRole('link', { name: 'عد إلى تسجيل الدخول', exact: true }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.locator('.auth-form-sub')).toBeVisible();
  await expect(page.getByText(resumeMessage, { exact: true })).toHaveCount(0);
  await signIn(page);
  await expect(page).toHaveURL(/\/student\/dashboard$/);
});
