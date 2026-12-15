/**
 * guest-landing.e2e.ts — رحلة الزائر على صفحة الهبوط (r164-k → world/2).
 *
 * Hermetic: لا خلفية — نقل وهمي (mock-transport) + خادم Vite للتطبيق
 * الحقيقي. الصفحة عامة فلا بذرة جلسة.
 *
 * r402: أُعيد تثبيت هذا الملف على سطح world الذي يخدمه `/` فعلًا
 * (WorldLanding). التثبيت السابق كان لا يزال يقيس واجهة andrew المتقاعدة
 * (`h1.w369-h1` و `.w369-footer`) فكان يقيس نصًّا لم يعد يُشحن. الآن كل
 * تأكيد يقرأ النص المنشور: عنوان الهيرو الحركي، علامة الترويسة، بوابة
 * «ابدأ»، وتذييل العالم بعموديه ودفتر صدقه.
 */
import { test, expect } from './fixtures/e2e';

test.describe('الصفحة العامة للزوار', () => {
  test('الهبوط يعرض مشهد أُلارا: عنوان الهيرو وهوية المنصّة (world/2)', async ({ page }) => {
    await page.goto('/');

    /* العنوان الجوهري المنشور: «جامعتك كلّها / في حسابٍ واحد.» — كلماته
       spans بلا مسافات في الـDOM (المسافات بصرية عبر الفاصل)، والجملة
       الكاملة على aria-label، فهو النص المنشور الذي يُقرأ. */
    const h1 = page.locator('h1.w2-hero-title');
    await expect(h1).toHaveAttribute('aria-label', 'جامعتك كلّها في حسابٍ واحد.');
    await expect(h1.locator('.w2-hero-line')).toHaveCount(2);
    await expect(h1.locator('.w2-hero-line').first()).toContainText('جامعتك');
    await expect(h1.locator('.w2-hero-line').last()).toContainText('حساب');

    /* العلامة في الترويسة + بوابة البدء الأساسية */
    await expect(page.getByRole('banner').locator('.w2-wordmark').first()).toContainText('أُلارا');
    await expect(page.getByRole('banner').getByRole('link', { name: 'ابدأ' })).toBeVisible();

    /* الوعد الأساسي للهيرو، ثم التذييل المنشور */
    await expect(page.locator('.w2-lede')).toContainText('في حساب واحد');
    const footer = page.locator('footer.w2-footer');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.getByText('منصّة عربية للجامعات ومؤسسات التعليم العالي')).toBeVisible();
    /* دفتر الصدق: التذييل يقول في سطر واحد أن الأرقام عيّنة */
    await expect(footer.getByText('الأرقام في العروض على هذه الصفحة عيّنات توضيحية.')).toBeVisible();
    /* خريطة الموقع الحقيقية: عمود «المنصّة» يربط بالمزايا */
    await expect(footer.getByRole('navigation', { name: 'المنصّة' }).getByRole('link', { name: 'المزايا' })).toBeVisible();
    await expect(footer.getByText('جميع الحقوق محفوظة')).toBeVisible();

    /* RTL بالهيكل — التطبيق عربي بالكامل (قفل index.html) */
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('الدعوة الأساسية: «أنشئ حسابك» تقود مباشرةً إلى إنشاء الحساب (r164-b → r405)', async ({ page }) => {
    await page.goto('/');

    /* الفعل الأساسي المنشور في الهيرو هو «أنشئ حسابك» — فعلٌ ومفعول،
       وأزرار البدء كلها تقود الزائر الجديد إلى نموذج إنشاء الحساب. */
    await page.getByRole('link', { name: 'أنشئ حسابك' }).first().click();
    await expect(page).toHaveURL(/\/auth\/register$/);
    /* الخطوة الأولى في صفحة التسجيل: اختيار الدور «من أنت؟» */
    await expect(page.getByRole('heading', { name: 'من أنت؟' })).toBeVisible();

    /* والعائد بصحبة حسابٍ يجد باب الدخول من صفحة التسجيل (القمع بالاتجاهين). */
    await page.getByRole('link', { name: /تسجيل الدخول/ }).first().click();
    await expect(page).toHaveURL(/\/auth$/);
    /* R315 (K-I): عنوان بوابة الدخول «مرحبا بعودتك» — بلا تشكيل. */
    await expect(page.getByRole('heading', { name: 'مرحبا بعودتك' })).toBeVisible();
  });
});
