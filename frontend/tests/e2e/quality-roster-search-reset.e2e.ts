import { test, expect } from './fixtures/e2e';
import { FIXED_NOW_ISO, QUALITY_COURSES, QUALITY_PROFESSORS } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

const term = 'لا-نتائج-تجريبية';
const rosters = [
  { route: 'courses', input: 'البحث في المقرّرات', sample: 'مقدمة في الخوارزميات', envelope: QUALITY_COURSES },
  { route: 'professors', input: 'البحث في الأساتذة', sample: 'د. ليلى الفيتوري', envelope: QUALITY_PROFESSORS },
];

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 } });

    for (const roster of rosters) {
      test(`${roster.route}: clear then re-enter the same search`, async ({ page }, testInfo) => {
        await installStatefulApi(page, [{
          method: 'GET', pattern: `**/api/v1/quality/${roster.route}*`, fulfill: ({ route }) => {
            const q = new URL(route.request().url()).searchParams.get('q') ?? '';
            return route.fulfill({ json: q ? { data: [], meta: { total: 0 } } : roster.envelope });
          },
        }]);
        await page.goto(`/quality/${roster.route}`);
        const input = page.getByRole('searchbox', { name: roster.input });
        const row = page.getByText(roster.sample, { exact: true }).first();
        const noMatch = page.getByText('لا نتائج مطابقة', { exact: true });
        const clear = page.getByRole('button', { name: 'مسح البحث' });
        await expect(row).toBeVisible();
        await input.fill(term);
        await expect(noMatch).toBeVisible();

        // Freeze the timer so all action and rendering time between Clear
        // and re-entry is within the debounce, even on a slow runner.
        const start = new Date(FIXED_NOW_ISO).getTime();
        await page.clock.install({ time: start });
        await page.clock.pauseAt(start + 60_000);
        await clear.press('Enter');
        await expect(input).toHaveValue('');
        await expect(row).toBeVisible();
        await input.fill(term);
        await page.clock.runFor(299);
        await expect(row).toBeVisible();
        await page.clock.runFor(1);
        await expect(input).toHaveValue(term);
        await expect(noMatch).toBeVisible();
        await expect(row).toHaveCount(0);

        await page.clock.resume();
        await noMatch.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath(`${roster.route}-${width}.png`) });
        await clear.press('Enter');
        await expect(input).toHaveValue('');
        await expect(row).toBeVisible();
      });
    }
  });
}
