import { test, expect } from './fixtures/e2e';

const contactError = 'أدخل اسمك الكامل؛ المسافات وحدها لا تكفي.';

test('contact draft keeps a blank trimmed name on the page and links the Arabic field error', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#contact');
  const form = page.getByRole('form', { name: 'مسوّدة طلب التواصل' });
  const name = form.getByRole('textbox', { name: 'الاسم الكامل', exact: true });
  const submit = form.getByRole('button', { name: 'تابع إلى التسجيل' });

  await form.getByLabel('البريد الجامعي').fill('student@example.test');
  await name.fill('   ');
  await submit.press('Enter');

  await expect(page).toHaveURL(/\/#contact$/);
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription(contactError);
  await expect(form.getByRole('alert')).toHaveText(contactError);

  await name.fill('سلمى نادر');
  await expect(name).not.toHaveAttribute('aria-invalid');
  await expect(form.getByRole('alert')).toHaveCount(0);
});

test('a valid Arabic contact name reaches the real registration form with only name and email', async ({ page }) => {
  await page.goto('/#contact');
  const form = page.getByRole('form', { name: 'مسوّدة طلب التواصل' });
  await form.getByLabel('الاسم الكامل', { exact: true }).fill('  سلمى نادر  ');
  await form.getByLabel('البريد الجامعي').fill('student@example.test');
  await form.getByLabel('ملاحظات').fill('اختبار، لا يغادر المسوّدة');
  await form.getByRole('button', { name: 'تابع إلى التسجيل' }).click();

  await expect(page).toHaveURL(/\/auth\/register$/);
  expect(await page.evaluate(() => history.state?.usr?.terminalRegistration)).toEqual({
    fullName: 'سلمى نادر',
    email: 'student@example.test',
  });
  await page.getByRole('button', { name: /^طالب/ }).click();
  await expect(page.locator('input[name="firstName"]')).toHaveValue('سلمى');
  await expect(page.locator('input[name="lastName"]')).toHaveValue('نادر');
  await expect(page.locator('input[name="email"]')).toHaveValue('student@example.test');
});
