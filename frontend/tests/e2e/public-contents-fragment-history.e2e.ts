import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

async function expectSeated(target: Locator) {
  await expect.poll(() => target.evaluate(el => {
    const top = el.getBoundingClientRect().top;
    const header = document.querySelector('header')!.getBoundingClientRect().bottom;
    return top >= header && top <= header + 170;
  }), { timeout: 3_000 }).toBe(true);
}

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

const sheets = [
  { route: '/about', ids: ['about-statement', 'about-builders'], railWidth: 1440 },
  { route: '/capabilities', ids: ['cap-live', 'cap-demo'], railWidth: 1440 },
  { route: '/campus', ids: ['campus-life', 'campus-roles'], railWidth: 1920 },
] as const;

for (const { route, ids: [first, second], railWidth } of sheets) {
  const scenarios = [
    { width: 390, rail: false, fallback: false },
    { width: railWidth, rail: true, fallback: false },
    { width: railWidth, rail: true, fallback: true },
  ];
  // Campus only seats the rail outside its wide preview column.
  if (route === '/campus') scenarios.push({ width: 1440, rail: false, fallback: false });

  for (const { width, rail, fallback } of scenarios) {
    test(`${route} follows fragment history at ${width}px${fallback ? ' without Navigation API' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      if (fallback) await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
      await page.goto(rail ? route : `${route}#${first}`);
      const toc = page.locator('.r405-toc');
      const firstLink = toc.locator(`a[href="#${first}"]`);
      const secondLink = toc.locator(`a[href="#${second}"]`);
      const firstTarget = page.locator(`#${first}`);
      const secondTarget = page.locator(`#${second}`);

      if (rail) {
        await expect(toc).toBeVisible();
        await firstLink.press('Enter');
        await expect(firstTarget).toBeFocused();
      } else await expect(toc).toBeHidden();
      await expect(page).toHaveURL(new RegExp(`#${first}$`));
      await expectSeated(firstTarget);

      if (rail) await secondLink.click();
      else await page.goto(`${route}#${second}`);
      await expect(page).toHaveURL(new RegExp(`#${second}$`));
      await expectSeated(secondTarget);

      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`#${first}$`));
      await expectSeated(firstTarget);
      if (rail) await expect(firstLink).toHaveAttribute('aria-current', 'location');
      const capture = !fallback && process.env.ULARA_PUBLIC_WAVE10_CAPTURES;
      if (capture) await page.screenshot({ path: `${capture}/${route.slice(1)}-back-${width}.png` });

      await page.goForward();
      await expect(page).toHaveURL(new RegExp(`#${second}$`));
      await expectSeated(secondTarget);
      if (rail) await expect(secondLink).toHaveAttribute('aria-current', 'location');
    });
  }
}
