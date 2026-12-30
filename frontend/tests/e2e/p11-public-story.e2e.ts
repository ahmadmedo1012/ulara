import { test, expect } from './fixtures/e2e';

test('يظهر تعريف أُلارا وطريق الإمكانات في أول شاشة هاتف', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('#hero');
  const name = hero.locator('.tl-hero-name');
  const explore = hero.getByRole('link', { name: 'مرّر للاستكشاف' });
  await expect(hero.getByRole('heading', { level: 1 })).toHaveText('أُلارا، نظام تشغيل المؤسسة التعليمية');
  await expect(name).toBeInViewport({ ratio: 1 });
  await expect(explore).toBeInViewport({ ratio: 1 });
  await explore.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#product$/);
  await expect(page.locator('#product').getByRole('heading', { level: 2 })).toBeInViewport();
});

test('يبقى الرسم أسفل شريط التنقل وتعمل الفصول بلوحة المفاتيح في الوضع الأفقي', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('#hero');
  const drawing = hero.locator('.tl-hero-art');
  await expect(drawing).toBeVisible();
  const top = (await drawing.boundingBox())!.y;
  const header = (await page.getByRole('banner').boundingBox())!;
  expect(top).toBeGreaterThanOrEqual(header.y + header.height);
  const course = hero.getByRole('button', { name: 'تشغيل المقرّر' });
  await course.focus();
  await page.keyboard.press('Enter');
  await expect(course).toHaveAttribute('aria-current', 'step');
  await expect(course).toBeFocused();
  await expect(course).toBeInViewport({ ratio: 1 });
});

test('تتغير نتيجة الهاتف مع المدخلات وتبقى الافتراضات معلنة', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#calculator');
  const calculator = page.locator('#calculator');
  const glimpse = calculator.getByRole('link', { name: /التقدير حسب المدخلات/ });
  await expect(calculator.getByText(/سيناريو توضيحي، لا وعد بالتوفير/)).toBeVisible();
  await expect(glimpse).toContainText('267');
  const weeks = calculator.getByRole('textbox', { name: 'أسابيع الفصل' });
  await weeks.fill('10');
  await expect(glimpse).toContainText('201');
  await weeks.fill('0');
  await weeks.blur();
  await expect(weeks).toHaveAttribute('aria-invalid', 'true');
  await expect(glimpse).toContainText('البيانات غير مكتملة');
  await expect(calculator.getByRole('button', { name: 'تابع إلى التسجيل' })).toBeDisabled();
  await weeks.fill('10');
  await glimpse.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#calculator-result$/);
  await expect(page.locator('#calculator-result')).toBeFocused();
  await expect(page.locator('#calculator-result').getByRole('heading')).toBeInViewport();
  const number = page.locator('#calculator-result .terminal-animated-number');
  await expect(number.locator('.terminal-motion-sr')).toHaveText('201');
  await expect(number.locator('[aria-hidden=true]')).toHaveText('201');
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`تبقى قراءة الرسم والنص ممكنة في نافذة أفقية قصيرة (${reducedMotion})`, async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 320 });
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    const hero = page.locator('#hero');
    const title = hero.locator('.tl-hero-name');
    const opening = hero.locator('[data-terminal-hero-card="0"]');
    const explore = hero.getByRole('link', { name: 'مرّر للاستكشاف' });
    await expect(title).toBeInViewport({ ratio: 1 });
    if (reducedMotion === 'reduce') {
      await expect(hero.locator('.tl-hero-art')).toBeHidden();
      await expect(hero.locator('.tl-hero-index')).toBeHidden();
      const art = (await opening.locator('.tl-hero-still').boundingBox())!;
      const name = (await title.boundingBox())!;
      const copy = (await opening.locator('[data-terminal-hero-title]').boundingBox())!;
      expect(name.y + name.height).toBeLessThanOrEqual(art.y);
      expect(art.y + art.height).toBeLessThanOrEqual(copy.y);
      await explore.scrollIntoViewIfNeeded();
    } else {
      const art = (await hero.locator('.tl-hero-art').boundingBox())!;
      const header = (await page.getByRole('banner').boundingBox())!;
      expect(art.y).toBeGreaterThanOrEqual(header.y + header.height);
      for (const node of [title, opening.locator('.tl-hero-plate'), opening.locator('.tl-hero-beat'), explore]) {
        const box = (await node.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(art.x + art.width - 1);
        expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
        await expect(node).toBeInViewport({ ratio: 1 });
      }
      const roles = hero.getByRole('button', { name: 'الأدوار والصلاحيات' });
      await roles.focus();
      await page.keyboard.press('Enter');
      await expect(roles).toHaveAttribute('aria-current', 'step');
      await expect(roles).toBeFocused();
      await expect(roles).toBeInViewport({ ratio: 1 });
    }
    await expect(explore).toBeInViewport({ ratio: 1 });
    await explore.focus();
    await expect(explore).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#product$/);
  });
}
