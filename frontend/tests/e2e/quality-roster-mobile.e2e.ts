import { test, expect } from './fixtures/e2e';
import { QUALITY_PROFESSORS } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

const teacher = {
  ...QUALITY_PROFESSORS.data[0]!,
  satisfaction: 4.2,
  satisfactionEstimated: true,
  responseHoursEstimated: false,
};

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`قوائم ضمان الجودة · ${themeSeed}`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

    for (const config of [
      { route: '/quality/courses?metric=attendance', phoneCells: 6, desktopCells: 8, identity: 'مقدمة في الخوارزميات' },
      { route: '/quality/professors', phoneCells: 6, desktopCells: 8, identity: 'ليلى الفيتوري' },
    ] as const) {
      test(`صفوف الهاتف تحتفظ بالبيانات دون تجاوز: ${config.route}`, async ({ page }) => {
        if (config.route === '/quality/professors') {
          await installStatefulApi(page, [{
            method: 'GET', pattern: '**/api/v1/quality/professors',
            fulfill: async ({ route }) => route.fulfill({ json: { data: [teacher], meta: { total: 1 } } }),
          }]);
        }
        await page.goto(config.route);
        const row = page.locator('.hr-scope .tbl-stack tbody tr').first();
        await expect(row).toContainText(config.identity);
        const cells = row.locator('td');
        await expect(cells).toHaveCount(config.phoneCells);
        await expect(row).toHaveCSS('display', 'grid');
        await expect(cells.first()).toHaveCSS('grid-column-start', '1');
        await expect(cells.first()).toHaveCSS('grid-column-end', '-1');

        if (config.route === '/quality/professors') {
          await expect(cells.last()).toHaveCSS('grid-column-start', '1');
          await expect(cells.last()).toHaveCSS('grid-column-end', '-1');
          await expect(cells.last()).toContainText('92');
          await expect(row.locator('td[data-label="رضا الطلاب"] .qlt-row-estimate')).toBeVisible();
          await expect(row.locator('td[data-label="زمن الاستجابة"] .qlt-row-estimate')).toHaveCount(0);
          await expect(row.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '92');
        } else {
          await expect(row.locator('.qlt-course-metric')).toContainText('81');
          await expect(row.locator('.qlt-course-activity')).toContainText('12');
          await expect(row.locator('.qlt-course-activity')).toContainText('9');
          await expect(cells.last()).toContainText('100');
        }

        for (const [width, height] of [[320, 568], [390, 844], [430, 932]] as const) {
          await page.setViewportSize({ width, height });
          const geometry = await row.evaluate((el) => {
            const wrap = el.closest('.table-wrap')!;
            return {
              viewport: [innerWidth, innerHeight],
              documentWidth: document.documentElement.scrollWidth,
              overflow: wrap.scrollWidth - wrap.clientWidth,
              rowHeight: el.getBoundingClientRect().height,
            };
          });
          expect(geometry.viewport).toEqual([width, height]);
          expect(geometry.documentWidth).toBe(width);
          expect(geometry.overflow).toBe(0);
          if (width >= 390) expect(geometry.rowHeight).toBeLessThan(360);
        }

        for (const [width, height] of [[768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const) {
          await page.setViewportSize({ width, height });
          await expect(row).toHaveCSS('display', 'table-row');
          await expect(cells).toHaveCount(width <= 1024 ? config.phoneCells : config.desktopCells);
          await expect(row.locator('.qlt-row-estimate')).toBeHidden();
        }
      });
    }
  });
}
