import { test, expect } from './fixtures/e2e';

test.describe('guest live motion preferences', () => {
  test.use({ e2eRole: 'guest', viewport: { width: 1280, height: 800 } });

  test('Lenis tears down and resumes without a reload or native-scroll jump', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-lenis-on', '');
    const privacy = page.getByRole('link', { name: 'الخصوصية', exact: true }).last();
    await expect(privacy).toBeAttached();
    await page.evaluate(() => window.scrollTo({ top: 256, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(256);
    const y = await page.evaluate(() => window.scrollY);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(html).not.toHaveAttribute('data-lenis-on');
    expect(await page.evaluate(() => '__ulaLenis' in window)).toBe(false);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(html).toHaveAttribute('data-lenis-on', '');
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await expect(page).toHaveURL(/\/$/);
    await privacy.click();
    await expect(page).toHaveURL(/\/legal\/privacy$/);
    await expect(html).not.toHaveAttribute('data-lenis-on');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(html).not.toHaveAttribute('data-lenis-on');
    expect(await page.evaluate(() => '__ulaLenis' in window)).toBe(false);
  });
});
