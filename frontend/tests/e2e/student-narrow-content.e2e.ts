import { test, expect } from './fixtures/e2e';
import { LECTURE_ID, OFFERING_FULL, OFFERING_ID } from './fixtures/api-fixtures';

const FILENAME = 'Lecture01DataStructuresAlgorithmsComplexityImplementationNotesFinalRevision2026Semester.pdf';

test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

for (const theme of ['light', 'dark'] as const) {
  test.describe(`student narrow content · ${theme}`, () => {
    test.use({ themeSeed: theme, colorScheme: theme });

    test('all lecture controls including fullscreen have a full touch target at 360px', async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 360, height: 844 });
      // Exercise the longest toolbar even in headless environments without PiP.
      await page.addInitScript(() => {
        if (!document.pictureInPictureEnabled) {
          Object.defineProperty(document, 'pictureInPictureEnabled', { value: true });
        }
        if (!HTMLVideoElement.prototype.requestPictureInPicture) {
          HTMLVideoElement.prototype.requestPictureInPicture = () => Promise.reject(new Error('PiP is not invoked in this test'));
        }
      });
      await page.goto(`/student/lectures/${LECTURE_ID}`, { waitUntil: 'domcontentloaded' });
      const toolbar = page.locator('.vpc-controls');
      await expect(toolbar.getByRole('button', { name: 'نافذة معزولة' })).toBeVisible();
      await expect(toolbar.getByRole('button', { name: 'ملء الشاشة', exact: true })).toBeVisible();
      await toolbar.scrollIntoViewIfNeeded();
      const buttons = toolbar.getByRole('button');
      await expect(buttons).toHaveCount(7);
      for (const button of await buttons.all()) {
        const name = await button.getAttribute('aria-label');
        const metrics = await button.evaluate((el) => {
          const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
          const centerX = (left + right) / 2;
          const centerY = (top + bottom) / 2;
          const edges = [[left + 1, centerY], [right - 1, centerY], [centerX, top + 1], [centerX, bottom - 1]];
          return {
            width,
            height,
            hittable: edges.every(([x, y]) => el.contains(document.elementFromPoint(x!, y!))),
          };
        });
        expect(metrics.width, name ?? '').toBeGreaterThanOrEqual(44);
        expect(metrics.height, name ?? '').toBeGreaterThanOrEqual(44);
        expect(metrics.hittable, name ?? '').toBe(true);
      }
      await page.screenshot({ path: testInfo.outputPath('lecture-controls-360.png') });
    });

    test.describe('course materials', () => {
      test.use({
        apiOverrides: [{
          method: 'GET',
          path: `/offerings/${OFFERING_ID}/full`,
          json: { data: { ...OFFERING_FULL, materials: [{
            ...OFFERING_FULL.materials[0], name: FILENAME, url: `/api/v1/files/materials/${FILENAME}`,
          }] } },
        }],
      });

      for (const width of [360, 390, 430, 768]) {
        test(`unbroken filename stays inside its link at ${width}px`, async ({ page }, testInfo) => {
          await page.setViewportSize({ width, height: 844 });
          await page.goto(`/student/courses/${OFFERING_ID}`, { waitUntil: 'domcontentloaded' });
          const link = page.getByRole('link', { name: new RegExp(FILENAME.replace('.', '\\.')) });
          await expect(link).toBeVisible();
          await expect(link).toHaveAttribute('href', /[?&]ns=materials(?:&|$)/);
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          await link.scrollIntoViewIfNeeded();
          const geometry = await link.evaluate((row) => {
            const title = row.querySelector('.list-row-title')!;
            const filename = document.createRange();
            filename.selectNodeContents(title);
            const parts = Array.from(filename.getClientRects());
            const rect = row.getBoundingClientRect();
            return {
              direction: getComputedStyle(title).direction,
              lines: parts.length,
              left: Math.min(...parts.map((p) => p.left)) - Math.max(0, rect.left),
              right: Math.min(document.documentElement.clientWidth, rect.right) - Math.max(...parts.map((p) => p.right)),
            };
          });
          expect(geometry.left).toBeGreaterThanOrEqual(0);
          expect(geometry.right).toBeGreaterThanOrEqual(0);
          expect(geometry.direction).toBe('ltr');
          if (width < 600) expect(geometry.lines).toBeGreaterThan(1);
          if (width === 360) await page.screenshot({ path: testInfo.outputPath('course-material-name-360.png') });
        });
      }
    });
  });
}
