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
          { month: 'نوفمبر', attendancePct: 35, samples: 20 },
          { month: 'ديسمبر', attendancePct: 45, samples: 20 },
          { month: 'يناير', attendancePct: 55, samples: 20 },
          { month: 'فبراير', attendancePct: 65, samples: 20 },
          { month: 'مارس', attendancePct: 75, samples: 20 },
        ],
      } } }],
    });

    test('a rising attendance rate rises on the vertical axis in RTL', async ({ page }, testInfo) => {
      await page.goto('/owner/education');
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      const table = page.getByRole('table', { name: 'اتّجاه الحضور الشهري' });
      await expect(table.locator('tbody tr').getByRole('cell')).toHaveText([
        'أكتوبر', '25', 'نوفمبر', '35', 'ديسمبر', '45',
        'يناير', '55', 'فبراير', '65', 'مارس', '75',
      ]);
      const canvas = page.locator('[data-chart-frame]').filter({ has: table }).locator('canvas');
      await canvas.scrollIntoViewIfNeeded();
      const probe = () => canvas.evaluate((el: HTMLCanvasElement) => {
        const { width: w, height: h } = el;
        const data = el.getContext('2d')!.getImageData(0, 0, w, h).data;
        const sample = document.createElement('canvas').getContext('2d')!;
        sample.fillStyle = getComputedStyle(el).getPropertyValue('--success').trim();
        sample.fillRect(0, 0, 1, 1);
        const color = sample.getImageData(0, 0, 1, 1).data;
        const band = (start: number, end: number) => {
          let count = 0;
          let sumY = 0;
          for (let y = 0; y < h * .9; y++) {
            for (let x = Math.floor(w * start); x < w * end; x++) {
              const i = (y * w + x) * 4;
              if (data[i + 3]! < 200 || [0, 1, 2].some((c) => Math.abs(data[i + c]! - color[c]!) > 8)) continue;
              count++;
              sumY += y;
            }
          }
          return { count, y: count > 0 ? sumY / count : 0 };
        };
        return { early: band(.22, .32), late: band(.68, .78) };
      });
      await expect.poll(async () => {
        const { early, late } = await probe();
        return Math.min(early.count, late.count);
      }).toBeGreaterThan(8);
      await page.screenshot({ path: testInfo.outputPath(`owner-education-attendance-axis-${width}.png`) });
      const { early, late } = await probe();
      // Higher data values should occupy smaller canvas y coordinates.
      expect(early.y - late.y).toBeGreaterThan(10);
    });
  });
}
