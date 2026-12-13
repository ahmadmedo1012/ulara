/**
 * visual-captures.quality.ts — the r415 visual-quality belt (Subagent A).
 *
 * Two jobs, one hermetic spec (the shared e2e fixtures serve every
 * /api call, freeze the clock and seed the auth store — no backend,
 * no database):
 *
 *   1. CAPTURES — the M1 evidence matrix is re-photographed by the
 *      belt itself so it can never rot silently: 7 routes × {375,
 *      1440} × {light, dark} → 16 fullPage frames written to
 *      tests/quality/visual/evidence/ (the same filenames the M1
 *      capture wave committed).
 *
 *   2. OVERFLOW — the document-level zero-horizontal-overflow
 *      contract at {320, 375, 1920} × {light, dark} on all four
 *      routes, mirroring the r305 mobile-overflow standard
 *      (scrollingElement.scrollWidth ≤ innerWidth for guest
 *      surfaces; the shell's only scroll container .content joins
 *      the verdict on shell pages). 1920 guards the desktop edge the
 *      r305 belt doesn't cover.
 *
 * Structure note (learned the hard way — the first draft called
 * test.use in a route LOOP inside one describe and the dashboard
 * role seed silently lost to the loop's last write): every option
 * combination gets its OWN describe scope with exactly ONE
 * test.use — the same discipline as tests/pixel/pages.pixel.ts.
 *
 * Project: `quality` (additive in playwright.config.ts — the r305
 * precedent: the spec self-configures viewport/theme per describe).
 * Local recipe (own dev server, never a shared one):
 *   cd frontend && npx vite --port 53NN --strictPort &
 *   ULARA_E2E_BASE_URL=http://localhost:53NN \
 *     npx playwright test tests/quality/visual --project=quality
 */
import { test, expect } from '../../e2e/fixtures/e2e';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* ── the matrix ──────────────────────────────────────────────────── */

type Role = 'guest' | 'STUDENT';

const ROUTES: Array<{ path: string; name: string; role: Role; landmark: string }> = [
  { path: '/', name: 'home', role: 'guest', landmark: 'h1.w2-hero-title' },
  { path: '/auth', name: 'auth', role: 'guest', landmark: '.auth-card' },
  /* the shell's .topbar-title renders hidden on phones — the page
     heading is the honest "the dashboard actually rendered" signal. */
  { path: '/student/dashboard', name: 'student-dashboard', role: 'STUDENT', landmark: 'h1.pf-page-title' },
  { path: '/404', name: 'not-found', role: 'guest', landmark: 'main h1' },
  /* r422-a6 — the routed error register joins the matrix (guest
     seats; landmark = the sheet's own h1, same signal as /404). */
  { path: '/403', name: 'error-403', role: 'guest', landmark: 'main h1' },
  { path: '/500', name: 'error-500', role: 'guest', landmark: 'main h1' },
  { path: '/maintenance', name: 'maintenance', role: 'guest', landmark: 'main h1' },
];

const CAPTURE_VIEWPORTS = [
  { name: '375', width: 375, height: 812 },
  { name: '1440', width: 1440, height: 900 },
] as const;

const OVERFLOW_VIEWPORTS = [
  { name: '320', width: 320, height: 800 },
  { name: '375', width: 375, height: 812 },
  { name: '1920', width: 1920, height: 1080 },
] as const;

const THEMES = ['light', 'dark'] as const;

const EVIDENCE_DIR = path.resolve(fileURLToPath(new URL('.', import.meta.url)), 'evidence');

/* ── 1 · captures ────────────────────────────────────────────────── */

for (const theme of THEMES) {
  for (const vp of CAPTURE_VIEWPORTS) {
    for (const route of ROUTES) {
      test.describe(`capture · ${vp.name} · ${theme} · ${route.name}`, () => {
        test.use({
          e2eRole: route.role,
          themeSeed: theme,
          colorScheme: theme,
          viewport: { width: vp.width, height: vp.height },
        });

        test('renders and is photographed', async ({ page }) => {
          await page.goto(route.path, { waitUntil: 'networkidle' });
          // The page actually rendered its primary landmark — the shot
          // is evidence of a real surface, never a blank or error plate.
          await expect(page.locator(route.landmark).first()).toBeVisible({ timeout: 20_000 });
          await page.waitForTimeout(1200); // fonts + entrance settle
          fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
          await page.screenshot({
            path: path.join(EVIDENCE_DIR, `${route.name}-${vp.name}-${theme}.png`),
            fullPage: true,
          });
        });
      });
    }
  }
}

/* ── 2 · overflow contracts ──────────────────────────────────────── */

for (const theme of THEMES) {
  for (const vp of OVERFLOW_VIEWPORTS) {
    for (const route of ROUTES) {
      test.describe(`overflow · ${vp.name} · ${theme} · ${route.name}`, () => {
        test.use({
          e2eRole: route.role,
          themeSeed: theme,
          colorScheme: theme,
          viewport: { width: vp.width, height: vp.height },
        });

        test(`${route.path} — zero horizontal overflow at ${vp.name}`, async ({ page }) => {
          await page.goto(route.path, { waitUntil: 'networkidle' });

          // The r305 mobile-overflow verdict, self-contained: the guest
          // surfaces scroll the body, so scrollingElement is the signal;
          // the shell's ONLY scroll container is .content (body never
          // scrolls there) — its scrollWidth joins the verdict when the
          // shell is mounted. A 1px tolerance absorbs sub-pixel
          // rounding, never real overflow.
          const report = await page.evaluate(() => {
            const scrolling = document.scrollingElement;
            const content = document.querySelector<HTMLElement>('.content');
            return {
              innerWidth: window.innerWidth,
              docScrollWidth: scrolling ? scrolling.scrollWidth : -1,
              contentScrollWidth: content ? content.scrollWidth : null,
              contentClientWidth: content ? content.clientWidth : null,
            };
          });
          expect(
            report.docScrollWidth,
            `document scrollWidth (${report.docScrollWidth}) must not exceed innerWidth (${report.innerWidth}) on ${route.path} @${vp.name}/${theme}`,
          ).toBeLessThanOrEqual(report.innerWidth);
          if (report.contentScrollWidth !== null && report.contentClientWidth !== null) {
            expect(
              report.contentScrollWidth,
              `shell .content scrollWidth (${report.contentScrollWidth}) must not exceed clientWidth (${report.contentClientWidth}) on ${route.path} @${vp.name}/${theme}`,
            ).toBeLessThanOrEqual(report.contentClientWidth);
          }
        });
      });
    }
  }
}
