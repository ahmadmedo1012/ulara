import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`FAQ search matches rendered answers and respects categories at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/help');
    const search = page.getByRole('searchbox');
    const questions = page.locator('.p369-faq-item');
    const browsers = questions.filter({ has: page.locator('summary').filter({ hasText: 'ما المتصفحات المدعومة؟' }) });
    await expect(questions).toHaveCount(9);
    await search.fill('FIREFOX');
    await expect(browsers).toBeVisible({ timeout: 3_000 });
    await expect(questions).toHaveCount(1);
    await browsers.locator('summary').press('Enter');
    await expect(browsers.getByText('Firefox', { exact: true })).toBeVisible();
    if (process.env.ULARA_PUBLIC_WAVE4_CAPTURES) {
      await browsers.evaluate(e => e.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE4_CAPTURES}/faq-${width}.png` });
    }

    await page.getByRole('button', { name: 'الدخول', exact: true }).click();
    await expect(questions).toHaveCount(0);
    await page.locator('.r405-help-empty-actions').getByRole('button', { name: 'مسح البحث' }).press('Enter');
    await expect(questions).toHaveCount(9);
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await search.fill('صفحة استعادة كلمة المرور');
    await expect(questions).toHaveCount(1);
    await expect(questions.first().locator('summary')).toHaveText(/نسيت كلمة المرور/);
  });
}

test('an ordinary matching question still highlights the typed title term', async ({ page }) => {
  await page.goto('/help');
  await page.getByRole('searchbox').fill('المتصفحات');
  await expect(page.locator('summary mark')).toHaveText('المتصفحات');
});
