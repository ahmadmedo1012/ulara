import { test, expect } from './fixtures/e2e';

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`weekly calendar empty-day density, ${themeSeed}`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed, reducedMotion: 'reduce' });

    test('keeps quiet dates visible and puts more events in reach on phones', async ({ page }, info) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/student/calendar');
      const week = page.getByRole('tab', { name: 'أسبوع' });
      await week.press('Enter');
      await expect(week).toHaveAttribute('aria-selected', 'true');
      const panel = page.getByRole('tabpanel');
      const days = panel.getByRole('heading', { level: 4 });
      await expect(days).toHaveCount(7);
      const empty = panel.getByText('لا مواعيد', { exact: true }).first();
      await expect(empty).toBeVisible();
      const event = panel.getByRole('link').first();
      await expect(event).toHaveAttribute('href', /^\/student\//);
      const target = (await event.getAttribute('href'))!;
      await page.evaluate(() => document.fonts.ready);
      const geometry = () => empty.evaluate((status) => {
        const row = status.closest('.cal-wday')!;
        const heading = row.querySelector('h4')!.getBoundingClientRect();
        const text = status.getBoundingClientRect();
        const box = row.getBoundingClientRect();
        return { width: box.width, height: box.height,
          sameLine: text.top < heading.bottom && heading.top < text.bottom,
          fits: text.left >= box.left && text.right <= box.right };
      });
      if (process.env.P10_DENSITY_CAPTURE) {
        await panel.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await page.screenshot({ path: `${process.env.P10_DENSITY_CAPTURE}/calendar-week-${themeSeed}.png`, animations: 'disabled' });
        console.log(themeSeed, 390, await geometry());
      }
      for (const width of [320, 360, 390, 430, 740, 1280]) {
        await page.setViewportSize({ width, height: width === 740 ? 320 : 844 });
        const actual = await geometry();
        expect(actual.fits, `empty status stays inside ${width}px`).toBe(true);
        expect(actual.sameLine, `quiet weekday row at ${width}px`).toBe(width < 780);
        expect((await event.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(await page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await event.press('Enter');
      await expect.poll(() => new URL(page.url()).pathname).toBe(target);
      await info.attach('calendar-density-evidence', { body: `Verified 320, 360, 390, 430, 740x320 and 1280 widths in ${themeSeed}.`, contentType: 'text/plain' });
    });
  });
}
