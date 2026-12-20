import { test, expect } from './fixtures/e2e';

test.describe('الصفحة العامة للزوار', () => {
  test('الهبوط يعرض المشهد وثلاث مراحل وهوية المنصّة', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const hero = page.locator('[data-terminal-hero]');
    await expect(hero.getByRole('heading', { level: 1 })).toContainText('أعدنا ابتكار الحياة الجامعية');
    await expect(hero.locator('[data-terminal-hero-title]')).toHaveCount(3);
    await expect(hero.locator('canvas')).toBeVisible();
    const banner = page.getByRole('banner');
    await expect(banner.getByRole('link', { name: /أُلارا/ })).toBeVisible();
    await expect(banner.getByRole('link', { name: 'ابدأ الآن' })).toBeVisible();
    const footer = page.getByRole('contentinfo');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.getByText('منصّة عربية للجامعات ومؤسسات التعليم العالي.')).toBeVisible();
    await expect(footer.getByText('الأرقام والبيانات في العروض عيّنات توضيحية.')).toBeVisible();
    await expect(footer.getByRole('navigation', { name: 'تذييل المنصّة' }).getByRole('link', { name: 'الإمكانات' })).toHaveAttribute('href', '/capabilities');
    await expect(footer.getByText(/جميع الحقوق محفوظة/)).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('المشهد يشرح المنصّة دون الاعتماد على حركة التمرير', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const hero = page.locator('[data-terminal-hero]');
    const heading = hero.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText('أعدنا ابتكار الحياة الجامعية، من بوابة الحرم إلى قاعة الدرس. منصة ذكية تحوّل المسافة بين الطالب ومحاضرته… إلى منظومة واحدة مترابطة، تعمل تلقائيًا.');
    await expect(hero).not.toHaveAttribute('data-terminal-hero-ready');
    await expect(hero.locator('.tl-hero-stage')).toHaveCSS('position', 'relative');
    const chapters = hero.locator('[data-terminal-hero-card]');
    await expect(chapters).toHaveCount(3);
    for (const chapter of await chapters.all()) await expect(chapter).toHaveCSS('opacity', '1');
    await expect(hero.locator('[data-terminal-hero-detail]').last()).toContainText('وفق صلاحياتها');
    await expect(hero.getByRole('link', { name: 'مرّر للاستكشاف' })).toHaveAttribute('href', '#product');
  });

  test('تظهر الأقسام أثناء التمرير دون حجب روابطها', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const entry = page.locator('#entry-student');
    await expect(entry).not.toHaveAttribute('data-terminal-arrived');
    await entry.getByRole('heading').scrollIntoViewIfNeeded();
    await expect(entry).toHaveAttribute('data-terminal-arrived', '');
    await expect(entry).toHaveCSS('opacity', '1');
    const action = entry.getByRole('link', { name: 'سجّل كطالب' });
    await action.focus();
    await expect(action).toBeFocused();
    await expect(entry).toHaveCSS('animation-name', 'none');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(entry).not.toHaveAttribute('data-terminal-arrived');
    await expect(action).toBeVisible();
  });

  test('يضيء أثر التذييل مرة واحدة ويبقى رابط التسجيل قابلًا للتركيز', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    const trace = footer.locator('.tl-footer-trace');
    const action = footer.getByRole('link', { name: 'ابدأ الآن' });
    await expect(trace).not.toHaveAttribute('data-terminal-arrived');
    await trace.scrollIntoViewIfNeeded();
    await expect(trace).toHaveAttribute('data-terminal-arrived', '');
    await expect(trace).toHaveCSS('animation-name', 'tl-footer-trace-in');
    await expect(trace).toHaveCSS('animation-iteration-count', '1');
    await expect(trace).toHaveCSS('pointer-events', 'none');
    await expect(footer).toHaveCSS('background-image', /radial-gradient/);
    await action.focus();
    await expect(action).toBeFocused();
    await expect(action).toHaveAttribute('href', '/auth/register');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(trace).not.toHaveAttribute('data-terminal-arrived');
    await expect(trace).toHaveCSS('animation-name', 'none');
    await expect(trace).toHaveCSS('transform', 'none');
    await expect(action).toBeFocused();
  });

  test('تعمل خطوات المنصّة بأزرارها في النوافذ القصيرة وعلى سطح المكتب', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 540 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const journey = page.locator('#journey');
    const stage = journey.locator('.tl-feature-layout');
    const step = journey.getByRole('button', { name: /سلّم المحاضرات/ });
    const action = journey.getByRole('link', { name: 'ابنِ المنظومة التي تحتاجها' });
    await expect(stage).toHaveCSS('position', 'static');
    await step.click();
    await expect(step).toHaveAttribute('aria-pressed', 'true');
    await expect(journey.getByRole('heading', { name: 'سلّم المحاضرات والمواد' })).toBeVisible();
    await action.scrollIntoViewIfNeeded();
    await expect(action).toBeInViewport();

    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(stage).toHaveCSS('position', 'sticky');
    await journey.getByRole('button', { name: /حلّل الدرجات/ }).click();
    await expect(journey.getByRole('heading', { name: 'حلّل الدرجات والتقارير' })).toBeVisible();
    await expect(action).toBeInViewport();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(stage).toHaveCSS('position', 'static');
    await expect(journey.locator('.tl-feature-copy-step')).toHaveCSS('animation-name', 'none');
  });

  test('تظهر مسوّدة التواصل دون حجب الحقول ويصل الاسم والبريد إلى التسجيل', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const contact = page.getByRole('region', { name: 'تواصل معنا' });
    const form = contact.getByRole('form', { name: 'مسوّدة طلب التواصل' });
    await expect(form).not.toHaveAttribute('data-terminal-arrived');
    await form.getByRole('heading').scrollIntoViewIfNeeded();
    await expect(form).toHaveAttribute('data-terminal-arrived', '');
    await expect(form).toHaveCSS('animation-name', 'tl-contact-panel-in');
    await expect(form).toHaveCSS('opacity', '1');

    const name = form.getByLabel('الاسم الكامل');
    await name.focus();
    await expect(name).toBeFocused();
    await expect(form).toHaveCSS('--tl-contact-travel', '0px');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(form).not.toHaveAttribute('data-terminal-arrived');
    await expect(form).toHaveCSS('animation-name', 'none');
    await expect(name).toBeFocused();
    await name.fill('سلمى نادر');
    await form.getByLabel('البريد الجامعي').fill('student@example.test');
    await form.getByLabel('ملاحظات').fill('اختبار مسوّدة محلية');
    await contact.getByRole('button', { name: 'عرض المنصّة' }).click();
    await expect(form.getByLabel('كيف نساعدك؟')).toHaveValue('عرض المنصة');
    await form.getByRole('button', { name: 'تابع إلى التسجيل' }).click();
    await expect(page).toHaveURL(/\/auth\/register$/);
    await page.getByRole('button', { name: /^طالب/ }).click();
    await expect(page.locator('input[name="firstName"]')).toHaveValue('سلمى');
    await expect(page.locator('input[name="lastName"]')).toHaveValue('نادر');
    await expect(page.locator('input[name="email"]')).toHaveValue('student@example.test');
  });

  test('دعوة البدء إلى التسجيل، ومن التسجيل إلى الدخول', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('banner').getByRole('link', { name: 'ابدأ الآن' }).click();
    await expect(page).toHaveURL(/\/auth\/register$/);
    await expect(page.getByRole('heading', { name: 'من أنت؟' })).toBeVisible();
    await page.getByRole('link', { name: /تسجيل الدخول/ }).first().click();
    await expect(page).toHaveURL(/\/auth$/);
    await expect(page.getByRole('heading', { name: 'مرحبا بعودتك' })).toBeVisible();
  });
});
