import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`About omits the pre-launch Builders section at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/about');
    const sheet = page.locator('main .lg');
    await expect(sheet).toBeVisible();
    const headings = sheet.locator('section > h2[id], section .r405-statement h2[id]');
    const tocLinks = page.locator('.r405-toc a');
    const publicSections = ['about-statement', 'about-works', 'about-roles', 'about-data'];
    await expect.soft(sheet.locator('#about-builders')).toHaveCount(0, { timeout: 1_500 });
    await expect.soft(page.locator('a[href="#about-builders"], a[href="/about#about-builders"]')).toHaveCount(0, { timeout: 1_500 });
    expect.soft(await headings.evaluateAll(els => els.map(el => el.id))).toEqual(publicSections);
    expect.soft(await tocLinks.evaluateAll(els => els.map(el => el.getAttribute('href')))).toEqual(publicSections.map(id => `#${id}`));

    await page.goto('/about#about-data');
    const data = page.locator('#about-data');
    await expect(data).toBeInViewport();
    const policies = page.locator('section[aria-labelledby="about-data"]');
    await expect(policies.getByRole('link', { name: /سياسة الخصوصية/ })).toHaveAttribute('href', '/legal/privacy');
  });
}
