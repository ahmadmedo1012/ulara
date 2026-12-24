import { expect, test } from './fixtures/e2e';
import { STUDENT_DASHBOARD } from './fixtures/api-fixtures';

for (const width of [390, 1440]) {
  test.describe(`${width}px shell reading spine`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('uses the settled dashboard height without a viewport resize', async ({ page }, info) => {
      let resolveDashboard!: () => void;
      const dashboardReady = new Promise<void>(resolve => { resolveDashboard = resolve; });
      await page.route('**/api/v1/me/dashboard', async route => {
        await dashboardReady;
        await route.fulfill({ json: { data: STUDENT_DASHBOARD } });
      });
      const spine = page.locator('.ula-spine--shell');
      const rail = spine.locator('.ula-spine-rail');
      const chip = spine.locator('.ula-spine-chip');
      const content = page.locator('#main-content');
      const geometry = () => content.evaluate(el => ({ viewport: el.clientHeight, height: el.scrollHeight, body: el.querySelector('.content-inner')?.getBoundingClientRect().height }));
      const dashboard = '/student/dashboard';
      let pending: Awaited<ReturnType<typeof geometry>>;
      let start: Awaited<ReturnType<typeof geometry>>;
      try {
        await page.goto('/student/schedule');
        await expect(page.getByRole('heading', { level: 1, name: 'الجدول الدراسي' })).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await expect(rail).toBeVisible();
        start = await geometry();
        expect(start.height / start.viewport).toBeLessThan(1.6);
        if (width === 390) await page.locator('.topbar-mobile-toggle').click();
        await page.locator(`#app-primary-navigation a[href="${dashboard}"]`).click();
        await expect(page.locator('.pf-page-header[aria-busy="true"]')).toBeVisible();
        await expect(rail).toBeVisible();
        await expect(chip).toHaveCount(0);
        pending = await geometry();
      } finally {
        resolveDashboard();
      }
      await expect(page.getByRole('heading', { level: 2, name: 'ملخّص دراستك' })).toBeVisible();
      await expect.poll(async () => { const { viewport, height } = await geometry(); return height / viewport; }).toBeGreaterThan(1.6);
      const ready = await geometry();
      expect(ready.viewport).toBe(start.viewport);
      expect(ready.viewport).toBe(pending.viewport);
      expect(ready.body).toBeGreaterThan(pending.body ?? 0);
      console.log('SPINE_GEOMETRY ' + JSON.stringify({ width, start, pending, ready }));
      if (width === 1440) {
        try {
          await expect(chip).toBeVisible();
          await expect(chip.locator('b')).toHaveText('1');
        } finally {
          await page.screenshot({ path: info.outputPath('dashboard-settled.png'), animations: 'disabled' });
        }
      } else {
        await expect(chip).toBeHidden();
        await content.evaluate(el => el.scrollTo({ top: 350, behavior: 'instant' as ScrollBehavior }));
        await expect.poll(() => spine.locator('.ula-spine-rail-fill').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a)).toBeGreaterThan(0.05);
        await expect(rail).toBeVisible();
        await page.screenshot({ path: info.outputPath('compact-rail.png'), animations: 'disabled' });
      }
    });
  });
}
