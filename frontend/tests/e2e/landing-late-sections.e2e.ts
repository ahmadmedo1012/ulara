import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'guest', reducedMotion: 'no-preference', viewport: { width: 390, height: 844 } });

/** The sections under the hero arrive in their own file; a slow one must not break links to them. */
test('a hero link used before the lower sections arrive still lands on its section', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/TerminalBelowHero/, async (route) => { await held; await route.continue(); });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#hero').getByRole('link', { name: 'مرّر للاستكشاف' }).click();
  await expect(page).toHaveURL(/#product$/);
  await expect(page.locator('#product')).toHaveCount(0);
  release();
  await expect(page.locator('#product').getByRole('heading', { level: 2 })).toBeInViewport();
});

test('a section address still lands when the lower sections are very slow', async ({ page }) => {
  test.setTimeout(45_000);
  // Longer than the page's own wait for a section, which is a count of frames.
  await page.route(/TerminalBelowHero/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 12_000));
    await route.continue();
  });
  await page.goto('/#possibilities', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#possibilities')).toBeInViewport({ timeout: 20_000 });
});

test('Back returns to the same place further down the page', async ({ page }) => {
  await page.goto('/');
  const heading = page.locator('#r453-features-title');
  await heading.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(800);
  const left = await page.evaluate(() => scrollY);
  await page.evaluate(() => { history.pushState({}, '', '/help'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect(heading).toHaveCount(0);
  await page.goBack();
  await expect(heading).toBeAttached();
  await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - left)).toBeLessThan(5);
});
