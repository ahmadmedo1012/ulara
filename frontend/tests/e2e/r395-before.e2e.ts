/** r395-before — TEMPORARY before-evidence producer (producer lane A).
 *
 * Walks the student-family routes against the hermetic mock transport
 * and saves viewport shots (desk 1440 + phone 390) into
 * docs/redesign/r390/EVIDENCE/student/before/ so the better-interface
 * BEFORE report cites real images, not memory. Deleted at merge time —
 * the shots themselves are the artifact of record.
 *
 * R395_ROUTE_OVERRIDES='[["key","/path"],...]' re-scopes the walk.
 */
import { test } from './fixtures/e2e';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(new URL('.', import.meta.url).pathname, '../../../docs/redesign/r390/EVIDENCE/student/before');

type RoutePair = [string, string];

const DEFAULT_ROUTES: RoutePair[] = [
  ['dashboard', '/student/dashboard'],
  ['courses', '/student/courses'],
  ['course-detail', '/student/courses/offr_e2e_databases'],
  ['lecture-player', '/student/courses/offr_e2e_databases/lectures/lec_e2e_1'],
  ['results', '/student/results'],
  ['schedule', '/student/schedule'],
  ['achievements', '/achievements'],
  ['alerts', '/student/alerts'],
  ['social', '/student/social'],
  ['gamification', '/student/gamification'],
  ['profile', '/student/profile'],
  ['messages', '/student/messages'],
  ['matrix', '/student/matrix'],
  ['calendar', '/student/calendar'],
];

const ROUTES: RoutePair[] = process.env.R395_ROUTE_OVERRIDES
  ? (JSON.parse(process.env.R395_ROUTE_OVERRIDES) as RoutePair[])
  : DEFAULT_ROUTES;

const SIZES: Array<[string, { width: number; height: number }]> = [
  ['desk', { width: 1440, height: 900 }],
  ['phone', { width: 390, height: 844 }],
];

test.use({ e2eRole: 'STUDENT' });

test('r395 before shots — student family', async ({ page }) => {
  test.setTimeout(600_000);
  mkdirSync(OUT, { recursive: true });
  for (const [key, path] of ROUTES) {
    for (const [size, viewport] of SIZES) {
      await page.setViewportSize(viewport);
      await page.goto(`http://127.0.0.1:53041${path}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      // settle lazy chunks + reveal-on-scroll sections
      await page.evaluate(async () => {
        const sc =
          document.querySelector('.has-shell .content') ??
          document.querySelector('.content') ??
          document.scrollingElement;
        if (!sc) return;
        for (let y = 0; y < sc.scrollHeight; y += 700) {
          sc.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 25));
        }
        sc.scrollTo(0, 0);
      });
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(OUT, `${key}-${size}.png`) });
      await page.screenshot({ path: join(OUT, `${key}-${size}-full.png`), fullPage: true });
    }
  }
});
