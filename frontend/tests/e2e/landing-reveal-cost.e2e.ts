import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'guest', reducedMotion: 'no-preference' });

/** Headings far below the fold stay plain text until the visitor gets near them. */
test('a landing heading is split into words only as it comes near', async ({ page }) => {
  await page.goto('/');
  const heading = page.locator('#r453-features-title');
  await expect(page.locator('[data-terminal-hero-ready]')).toBeAttached();
  expect(await heading.evaluate((el) => el.childElementCount)).toBe(0);
  await heading.scrollIntoViewIfNeeded();
  await expect.poll(() => heading.evaluate((el) => el.childElementCount)).toBeGreaterThan(0);
});
