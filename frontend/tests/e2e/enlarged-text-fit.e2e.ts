import { test, expect } from './fixtures/e2e';

/* Root text at 200% on a narrow phone: nothing may hang off the screen. */
for (const width of [320, 390]) {
  test.describe(`200% text at ${width}px`, () => {
    test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce', viewport: { width, height: 844 } });
    for (const [route, selector] of [
      ['/student/dashboard', '.dash-indicators .ind-grade'],
      ['/student/lectures/lec_e2e_greedy', '.lecture-meta, .lecture-meta-title'],
    ] as const) {
      test(`${route} stays inside the screen`, async ({ page }) => {
        await page.goto(route);
        const parts = page.locator(selector);
        await parts.first().waitFor();
        await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
        await expect.poll(() => parts.evaluateAll((els) => els.filter((el) => {
          const box = el.getBoundingClientRect();
          return box.left < -1 || box.right > window.innerWidth + 1;
        }).length)).toBe(0);
      });
    }
  });
}

test.describe('landing footer links', () => {
  test.use({ e2eRole: 'guest', reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
  test('every fine link is at least 24x24', async ({ page }) => {
    await page.goto('/');
    const links = page.locator('.tl-footer-fine-links a');
    await links.first().waitFor();
    const small = await links.evaluateAll((els) => els.map((el) => el.getBoundingClientRect())
      .filter((box) => box.width < 24 || box.height < 24).length);
    expect(small).toBe(0);
  });
});

test.describe('night error sheets', () => {
  test.use({ themeSeed: 'dark', colorScheme: 'dark', reducedMotion: 'reduce' });
  for (const route of ['/403', '/500']) {
    test(`${route} keeps the petrol ground free of grain`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator('.nf-shell .auth-grain')).toBeHidden();
    });
  }
});
