import { test, expect } from './fixtures/e2e';
import { OWNER_EDUCATION } from './fixtures/api-fixtures';

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({
      e2eRole: 'OWNER', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 },
      apiOverrides: [{ method: 'GET', path: '/owner/education', json: { data: {
        ...OWNER_EDUCATION,
        attendanceTrend: [
          { month: 'أكتوبر', attendancePct: 25, samples: 20 },
          { month: 'نوفمبر', attendancePct: 40, samples: 20 },
          { month: 'ديسمبر', attendancePct: null, samples: 0 },
          { month: 'يناير', attendancePct: null, samples: 0 },
          { month: 'فبراير', attendancePct: 75, samples: 20 },
          { month: 'مارس', attendancePct: 90, samples: 20 },
        ],
      } } }],
    });

    test('does not draw measured attendance through months with no records', async ({ page }, testInfo) => {
      await page.goto('/owner/education');
      const frame = page.locator('[data-chart-frame]').filter({ has: page.getByRole('table', { name: 'اتّجاه الحضور الشهري' }) });
      await expect(frame.getByRole('row').filter({ hasText: 'ديسمبر' }).getByRole('cell')).toHaveText(['ديسمبر', '—']);
      await expect(frame.getByRole('row').filter({ hasText: 'يناير' }).getByRole('cell')).toHaveText(['يناير', '—']);
      const canvas = frame.locator('canvas');
      await canvas.scrollIntoViewIfNeeded();
      const readStroke = () => canvas.evaluate((el: HTMLCanvasElement) => {
        const { width: w, height: h } = el;
        const data = el.getContext('2d')!.getImageData(0, 0, w, h).data;
        const sample = document.createElement('canvas').getContext('2d')!;
        sample.fillStyle = getComputedStyle(el).getPropertyValue('--success').trim();
        sample.fillRect(0, 0, 1, 1);
        const color = sample.getImageData(0, 0, 1, 1).data;
        let edges = 0;
        let center = 0;
        // Sample the painted stroke, not its translucent fill or the axes.
        for (let y = Math.floor(h * .1); y < h * .85; y++) {
          for (let x = Math.floor(w * .08); x < w * .92; x++) {
            const i = (y * w + x) * 4;
            if (data[i + 3]! < 200 || [0, 1, 2].some((c) => Math.abs(data[i + c]! - color[c]!) > 8)) continue;
            if (x > w * .46 && x < w * .54) center++;
            if (x < w * .35 || x > w * .65) edges++;
          }
        }
        return { edges, center };
      });
      await expect.poll(async () => (await readStroke()).edges).toBeGreaterThan(12);
      await page.screenshot({ path: testInfo.outputPath(`owner-education-attendance-gaps-${width}.png`) });
      expect((await readStroke()).center).toBe(0);
    });
  });
}
