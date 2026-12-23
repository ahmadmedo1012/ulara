import { test, expect } from './fixtures/e2e';

test('يظهر تعريف أُلارا وطريق الإمكانات في أول شاشة هاتف', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('#hero');
  const name = hero.locator('.tl-hero-name');
  const explore = hero.getByRole('link', { name: 'مرّر للاستكشاف' });
  await expect(hero.getByRole('heading', { level: 1 })).toHaveText('أُلارا، نظام تشغيل الجامعة');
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
  await expect(glimpse).toContainText('756');
  const weeks = calculator.getByRole('textbox', { name: 'أسابيع الفصل' });
  await weeks.fill('10');
  await expect(glimpse).toContainText('504');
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
  await expect(number.locator('.terminal-motion-sr')).toHaveText('504');
  await expect(number.locator('[aria-hidden=true]')).toHaveText('504');
});
