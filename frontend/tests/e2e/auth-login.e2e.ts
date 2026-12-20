/**
 * auth-login.e2e.ts — رحلة تسجيل الدخول بنتائجه الثلاثة (r164-k).
 *
 * النقل الوهمي يجيب على POST /auth/login ديناميكيًا من جسم الطلب:
 *   - بيانات صحيحة     → 200 { data: { user, accessToken } }
 *   - كلمة مرور خاطئة  → 401 INVALID_CREDENTIALS برسالة عربية من الخلفية
 *   - بريد مقفل        → 429 TOO_MANY_REQUESTS (قفل المحاولات، A13 P2-1)
 * الصفحة تعرض رسالة الخلفية حرفيًا (authErrorView — D17-3).
 */
import { test, expect } from './fixtures/e2e';
import {
  LOCKED_EMAIL,
  LOGIN_FAILED_MESSAGE,
  LOGIN_LOCKED_MESSAGE,
  VALID_LOGIN,
  WRONG_LOGIN,
} from './fixtures/api-fixtures';

test.describe('تسجيل الدخول', () => {
  test('النجاح يحوّل إلى الصفحة الرئيسية للدور ويعرض لوحة ببيانات حقيقية', async ({ page }) => {
    await page.goto('/auth');

    await page.locator('#auth-email').fill(VALID_LOGIN.email);
    await page.locator('#auth-password').fill(VALID_LOGIN.password);
    await page.getByRole('button', { name: 'تسجيل الدخول' }).click();

    // ROLE_HOME.STUDENT — lib/nav.ts هو المصدر الوحيد للتحويل.
    await expect(page).toHaveURL(/\/student\/dashboard$/);

    /* R287 re-pin (r220/r221 reskin → patterns contract): the masthead
       h1 is the patterns PageHeader (pf-page-title), the greeting rides
       pf-page-desc, and the ONE TodayList owns its «اليوم» h2 — the same
       identity + real-data proof, on the shipped anatomy. */
    await expect(page.locator('h1.pf-page-title')).toHaveText('لوحة التحكم');
    await expect(page.locator('.pf-page-desc').first()).toContainText('أحمد');
    /* r402: the KPI band sits BELOW the fold on the shipped dashboard and its
       section is armed by the reveal observer (`.life-arm` → `life-in` on
       intersect), so a real reader scrolls to it — the belt does the same
       instead of asking an off-screen group to be "visible". */
    await page.locator('.dash-momentum').scrollIntoViewIfNeeded();
    await expect(page.locator('.sg-kpi-label').filter({ hasText: 'انتظام الدراسة' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'اليوم', exact: true })).toBeVisible();
  });

  test('تبقى حقول الدخول كاملة العرض قبل لوحة التجربة المفتوحة على الحاسوب المدمج', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/auth');
    const form = page.locator('.auth-form');
    const demo = form.getByRole('region', { name: 'حسابات جاهزة للتجربة السريعة' });
    const submit = form.getByRole('button', { name: 'تسجيل الدخول', exact: true });
    await expect(demo).toBeVisible();
    await expect(submit).toBeInViewport({ ratio: 1 });
    const email = (await page.locator('#auth-email').boundingBox())!;
    const go = (await submit.boundingBox())!;
    const panel = (await demo.boundingBox())!;
    expect(email.width).toBeGreaterThan(300);
    expect(panel.y).toBeGreaterThanOrEqual(go.y + go.height);
    const firstRow = demo.locator('.auth-demo-row').first();
    const credentials = (await firstRow.locator('.auth-demo-row-creds').boundingBox())!;
    const quickLogin = (await firstRow.getByRole('button', { name: /دخول سريع/ }).boundingBox())!;
    expect(quickLogin.x + quickLogin.width).toBeLessThanOrEqual(credentials.x + 1);
    await demo.getByRole('button', { name: 'إخفاء لوحة الحسابات' }).click();
    await expect(demo).toHaveCount(0);
    await expect(form.getByRole('button', { name: 'حسابات للتجربة' })).toBeFocused();
  });

  test('الفشل يعرض رسالة الخلفية العربية الصريحة ويبقى في البوابة', async ({ page }) => {
    await page.goto('/auth');

    await page.locator('#auth-email').fill(WRONG_LOGIN.email);
    await page.locator('#auth-password').fill(WRONG_LOGIN.password);
    await page.getByRole('button', { name: 'تسجيل الدخول' }).click();

    const error = page.locator('.auth-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveText(LOGIN_FAILED_MESSAGE);
    await expect(page).toHaveURL(/\/auth$/);
  });

  test('القفل (429) يعرض رسالة القفل لا رسالة بيانات الدخول', async ({ page }) => {
    await page.goto('/auth');

    await page.locator('#auth-email').fill(LOCKED_EMAIL);
    await page.locator('#auth-password').fill('أي-كلمة-مرور');
    await page.getByRole('button', { name: 'تسجيل الدخول' }).click();

    // A13 P2-1: القفل ليس مشكلة بيانات دخول — الرسالة تسمّي القفل.
    const error = page.locator('.auth-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveText(LOGIN_LOCKED_MESSAGE);
  });
});
