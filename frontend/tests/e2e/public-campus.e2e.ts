import { test, expect } from './fixtures/e2e';

test.describe('public campus product preview', () => {
  test('the opening leads to the real synthetic preview without leaving the page', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/campus');

    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText('بيئة جامعية رقمية من بيانات مؤسستك');
    const preview = page.locator('#campus-life');
    await expect(preview.getByRole('heading', { name: 'لوحة الطالب' })).toBeInViewport();
    await expect(preview.getByText('مساحة عمل أُلارا · بيانات تجريبية')).toBeInViewport();
    await expect(page.getByRole('link', { name: 'كيف تُبنى الكليات' })).toHaveAttribute('href', '/colleges');
    await expect(page.getByRole('link', { name: 'ما يعمل اليوم' })).toHaveAttribute('href', '/capabilities');

    const action = page.getByRole('link', { name: 'شاهد نموذج لوحة الطالب' });
    await action.focus();
    await expect(action).toBeFocused();
    await action.press('Enter');
    await expect(page).toHaveURL(/\/campus#campus-life$/);
    await expect(preview).toBeFocused();
    await expect(preview.getByRole('link', { name: 'السطح الحقيقي' })).toHaveAttribute('href', '/student/dashboard');
    await page.keyboard.press('Tab');
    await expect(preview.getByRole('link', { name: 'السطح الحقيقي' })).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(/\/campus$/);
  });

  test('the widescreen contents rail stays outside the product and heading column', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/campus');
    const rail = page.getByRole('navigation', { name: 'محتويات الصفحة' });
    const column = page.locator('.p369-t4');
    await expect(rail.getByRole('link', { name: 'لوحة الطالب' })).toBeVisible();
    await expect.poll(async () => {
      const [nav, content] = await Promise.all([rail.boundingBox(), column.boundingBox()]);
      return nav && content ? content.x - (nav.x + nav.width) : -1;
    }).toBeGreaterThan(0);
  });

  test.describe('dark phone', () => {
    test.use({ colorScheme: 'dark', themeSeed: 'dark' });
    test('the dark reduced-motion phone view keeps the title and preview visible', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/campus');
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
      for (const word of await page.locator('.p369-h1 .kh-word').all()) {
        await expect(word).toHaveCSS('opacity', '1');
        await expect(word).toHaveCSS('animation-name', 'none');
      }
      await expect(page.locator('#campus-life h2')).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

      await page.getByRole('button', { name: 'فتح القائمة' }).click();
      await page.locator('#p369-mobile-menu').getByRole('link', { name: 'القدرات' }).click();
      await expect(page).toHaveURL(/\/capabilities$/);
      await expect(page.locator('[data-public-presentation="terminal-ledger"]')).toBeVisible();
    });
  });
});
