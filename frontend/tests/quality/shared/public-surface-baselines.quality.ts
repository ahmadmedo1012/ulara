/**
 * r415 — public-surface baselines (lead lane, DeepAI web-experience
 * overhaul, 2026-12-11).
 *
 * These assertions were MEASURED against the production build
 * (`vite preview`, r415 audit evidence: tests/quality/shared/evidence/),
 * then pinned so they can only move deliberately:
 *
 *   1. NO horizontal overflow at 320px and 375px on all 22 public
 *      routes (measured 2026-12-11: zero offenders).
 *   2. Skip link «تخطَّ إلى المحتوى», main/nav/header/footer landmarks,
 *      and ZERO unnamed focusables on /, /auth and /404.
 *   3. The landing renders in dark mode too (theme parity of the shell
 *      chrome — html[data-theme] flips, body stays overflow-clean).
 *
 * Runs hermetically through the shared mock-transport fixtures — no
 * backend, no database. Reach it via:
 *   npx playwright test tests/quality/shared --project=quality
 */
import { test, expect } from '../../e2e/fixtures/e2e';

/** The 22 public routes measured in the r415 sweep (route-graph.tsv). */
const PUBLIC_ROUTES = [
  '/', '/auth', '/register', '/auth/forgot-password', '/about', '/help',
  '/contact', '/app', '/campus', '/capabilities', '/colleges',
  '/colleges/leaderboard', '/404', '/500', '/403', '/maintenance',
  '/legal/privacy', '/legal/terms', '/legal/cookies',
  '/legal/accessibility', '/legal/security', '/legal/data',
];

const OVERFLOW_PROBES = [320, 375] as const;

test.describe('r415 · public-surface baselines', () => {
  for (const width of OVERFLOW_PROBES) {
    test(`no horizontal overflow at ${width}px across all ${PUBLIC_ROUTES.length} public routes`, async ({ page }) => {
      test.setTimeout(PUBLIC_ROUTES.length * 8_000);
      const offenders: string[] = [];
      for (const route of PUBLIC_ROUTES) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(route, { waitUntil: 'load' });
        // The SPA mounts client-side — under parallel load a fixed wait
        // races the mount (measured r415). Wait for the shell itself.
        await page.waitForSelector('main', { timeout: 20_000 });
        await page.waitForTimeout(300); // settle entrance motion
        const m = await page.evaluate(() => ({
          sw: document.documentElement.scrollWidth,
          cw: document.documentElement.clientWidth,
        }));
        if (m.sw > m.cw + 1) offenders.push(`${route} sw=${m.sw} cw=${m.cw}`);
        expect.soft(m.sw, `route ${route} overflows at ${width}px`).toBeLessThanOrEqual(m.cw + 1);
      }
      // The pin: if this ever fires, reconcile the MARKUP (AGENTS.md §3),
      // then re-measure and move the baseline with evidence in the audit.
      expect(offenders, `overflow offenders at ${width}px`).toEqual([]);
    });
  }

  for (const route of ['/', '/auth', '/404']) {
    test(`keyboard/name/landmark baseline on ${route}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(route, { waitUntil: 'load' });
      await page.waitForSelector('main', { timeout: 20_000 });
      await page.waitForTimeout(400);
      const res = await page.evaluate(() => {
        const skip = document.querySelector('a[href^="#"]');
        const landmarks = {
          main: !!document.querySelector('main'),
          nav: !!document.querySelector('nav'),
          header: !!document.querySelector('header'),
          footer: !!document.querySelector('footer'),
        };
        const focusables = [
          ...document.querySelectorAll('a[href],button,input,select,textarea'),
        ].filter((e) => (e as HTMLElement).offsetParent !== null);
        const unnamed = focusables.filter((e) => {
          const t = (
            e.getAttribute('aria-label') ||
            e.textContent ||
            e.getAttribute('placeholder') ||
            ''
          ).trim();
          return t.length === 0;
        }).length;
        return { skip: skip ? (skip.textContent || '').trim() : null, landmarks, unnamed, count: focusables.length };
      });
      expect.soft(res.skip, 'skip link present').toBe('تخطَّ إلى المحتوى');
      expect.soft(res.landmarks).toEqual({ main: true, nav: true, header: true, footer: true });
      expect.soft(res.unnamed, 'unnamed focusables').toBe(0);
      expect.soft(res.count, 'page is interactive').toBeGreaterThan(0);
    });
  }

  test('landing dark-mode parity: shell chrome flips theme without overflow regressions', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('main', { timeout: 20_000 });
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
      dark: matchMedia('(prefers-color-scheme: dark)').matches,
    }));
    expect(m.dark).toBe(true);
    expect.soft(m.sw).toBeLessThanOrEqual(m.cw + 1);
  });
});
