import { test, expect } from './fixtures/e2e';

for (const theme of ['light', 'dark'] as const) {
  test.describe(theme, () => {
    test.use({e2eRole: 'STUDENT', themeSeed: theme, reducedMotion: 'reduce', viewport: {width: 1024, height: 844}});
    test('AR breadcrumb keeps its own text and never paints over adjacent controls', async ({ page }, info) => {
      await page.goto('/student/ar');
      const topbar = page.getByRole('banner');
      const trail = topbar.getByRole('navigation', {name: 'مسار الصفحة'});
      const current = trail.locator('.r404-crumb-page');
      const kicker = trail.locator('.topbar-kicker');
      await expect(current).toHaveText('تجارب AR/VR', {timeout: 30_000});
      await expect(kicker).toHaveText('المعامل والتقنيات');
      await page.evaluate(() => document.fonts.ready);
      for (const width of [921, 1024, 1280]) {
        await page.setViewportSize({width, height: 844});
        const geometry = await trail.evaluate(el => {
          const rect = (element: Element) => element.getBoundingClientRect();
          const group = el.querySelector('.topbar-kicker')!;
          const title = el.querySelector('.r404-crumb-page')!;
          const nav = rect(el);
          const current = rect(title);
          const range = document.createRange();
          range.selectNodeContents(group);
          const groupText = range.getBoundingClientRect();
          const groupBox = rect(group);
          const overflow = getComputedStyle(group).overflowX;
          const paintedStart = overflow === 'hidden' ? Math.max(groupText.left, groupBox.left) : groupText.left;
          return {
            available: current.width,
            intrinsic: title.scrollWidth,
            trailFits: el.scrollWidth <= Math.ceil(nav.width),
            textSeparated: paintedStart >= current.right,
            ellipsis: getComputedStyle(group).textOverflow,
          };
        });
        expect(geometry.trailFits, `${width}px trail overflow`).toBe(true);
        expect(geometry.textSeparated, `${width}px kicker overlaps the page label`).toBe(true);
        expect(geometry.ellipsis).toBe('ellipsis');
        expect(geometry.available).toBeGreaterThan(0);
        if (width === 1024) {
          expect(Math.ceil(geometry.available)).toBeGreaterThanOrEqual(geometry.intrinsic);
          const png = await topbar.screenshot({ animations: 'disabled', scale: 'css' });
          await info.attach(`AR-topbar-${theme}`, {body: png, contentType: 'image/png'});
          if (process.env.ULARA_TOPBAR_EVIDENCE) {
            await topbar.screenshot({path: `${process.env.ULARA_TOPBAR_EVIDENCE}/top-${theme}-after.png`, animations: 'disabled', scale: 'css'});
          }
        }
      }
    });
  });
}
