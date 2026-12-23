import { test, expect } from './fixtures/e2e';
import { STUDENT_DASHBOARD } from './fixtures/api-fixtures';

type KpiSample = { t: number; value: string };
type KpiWindow = Window & { kpiTrace?: KpiSample[] };

const profiles = [
  ['pace', 390, 844, 'light'],
  ['pace', 1280, 800, 'dark'],
  ['reduce', 390, 844, 'light'],
  ['switch', 1280, 800, 'dark'],
] as const;

for (const [mode, width, height, themeSeed] of profiles) {
  test.describe(`student KPI ${mode} ${width}`, () => {
    test.use({
      e2eRole: 'STUDENT',
      viewport: { width, height },
      reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference',
      themeSeed,
      colorScheme: themeSeed,
    });

    test('settles honestly with limited writes and no reduced-motion replay', async ({ page }) => {
      let release!: () => void;
      const responseHeld = new Promise<void>((resolve) => { release = resolve; });
      await page.route('**/api/v1/me/dashboard', async (route) => {
        await responseHeld;
        await route.fulfill({ json: { data: STUDENT_DASHBOARD } });
      });
      await page.goto('/student/dashboard');
      await expect(page.locator('.has-shell .skeleton').first()).toBeVisible();
      await page.evaluate(() => {
        const ledger: KpiSample[] = [];
        (window as KpiWindow).kpiTrace = ledger;
        const watch = new MutationObserver(() => {
          const label = [...document.querySelectorAll('.sg-kpi-label')]
            .find((node) => node.textContent === 'نقاط الإنجاز');
          const metric = label?.parentElement?.querySelector('.sg-kpi-value');
          const value = metric?.textContent?.trim().replace(/[,\s٬]/g, '');
          if (value !== undefined && value !== ledger.at(-1)?.value) {
            ledger.push({ t: performance.now(), value });
          }
        });
        watch.observe(document.body, { subtree: true, characterData: true, childList: true });
      });
      release();

      if (mode === 'switch') {
        await page.waitForFunction(() => Boolean((window as KpiWindow).kpiTrace?.length));
        await page.emulateMedia({ reducedMotion: 'reduce' });
      }
      const band = page.locator('.sg-kpi').filter({ hasText: 'نقاط الإنجاز' }).first();
      await expect(band).toBeVisible();
      await band.scrollIntoViewIfNeeded();
      await expect(band.locator('.sg-kpi-value')).toHaveText(/1[,٬]?240/);
      if (mode === 'switch') {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        // Cover the full legacy count window so a restarted count cannot pass.
        await page.waitForTimeout(850);
      }

      const values = await page.evaluate(() => (window as KpiWindow).kpiTrace?.map(({ value }) => value) ?? []);
      expect(values.at(-1)).toBe('1240');
      if (mode === 'pace') {
        expect(values[0]).toBe('0');
        expect(values.length).toBeGreaterThan(2);
        expect(values.length).toBeLessThanOrEqual(16);
      } else if (mode === 'reduce') {
        expect(values).toEqual(['1240']);
      } else {
        expect(values.indexOf('1240')).toBe(values.length - 1);
      }
    });
  });
}
