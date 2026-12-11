/**
 * r415 — authenticated-surface baselines (lead lane, DeepAI
 * web-experience overhaul, 2026-12-11).
 *
 * Same measurement grammar as public-surface-baselines.quality.ts, but
 * inside the app shell with roles seeded through the hermetic mock
 * transport (no backend, no database):
 *
 *   - the student dashboard and the courses page render with clean
 *     landmarks, zero unnamed focusables and no horizontal overflow
 *     at 320/375/1280;
 *   - the same holds for one surface per remaining role (teacher,
 *     admin, quality, owner) at 1280;
 *   - reduced-motion emulation keeps the dashboard overflow-clean and
 *     the shell landmarks intact (WCAG 2.2 · 2.3.3 posture).
 *
 * Reach it via:
 *   npx playwright test tests/quality/shared --project=quality
 */
import { test, expect, type E2eRole } from '../../e2e/fixtures/e2e';

interface SurfaceCheck {
  sw: number;
  cw: number;
  landmarks: { main: boolean; nav: boolean; header: boolean; footer: boolean };
  unnamed: number;
  interactive: number;
}

async function measure(page: import('@playwright/test').Page, width: number): Promise<SurfaceCheck> {
  await page.setViewportSize({ width, height: 800 });
  // The app shell rides a lazy boundary (App.tsx r360 F1) — under parallel
  // load a fixed wait races the mount (measured r415). Wait for the shell.
  await page.waitForSelector('main', { timeout: 20_000 });
  await page.waitForTimeout(400); // settle shell entrance motion
  return page.evaluate(() => {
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
    return {
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
      landmarks,
      unnamed,
      interactive: focusables.length,
    };
  });
}

const WIDTHS = [320, 375, 1280] as const;

test.describe('r415 · student surfaces (STUDENT role)', () => {
  test.use({ e2eRole: 'STUDENT' });

  for (const route of ['/student/dashboard', '/student/courses'] as const) {
    for (const width of WIDTHS) {
      test(`student ${route} holds landmarks/names/no-overflow at ${width}px`, async ({ page }) => {
        await page.goto(route, { waitUntil: 'load' });
        const m = await measure(page, width);
        // The app shell ships header/nav/main but NO footer landmark (the public
// shells do) — measured r415; do not force an app-shell footer.
expect.soft({ main: m.landmarks.main, nav: m.landmarks.nav, header: m.landmarks.header })
          .toEqual({ main: true, nav: true, header: true });
        expect.soft(m.unnamed, 'unnamed focusables').toBe(0);
        expect.soft(m.sw, 'horizontal overflow').toBeLessThanOrEqual(m.cw + 1);
        expect.soft(m.interactive, 'page is interactive').toBeGreaterThan(0);
      });
    }
  }

  test('reduced-motion emulation keeps the student dashboard clean at 375', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/student/dashboard', { waitUntil: 'load' });
    const m = await measure(page, 375);
    // The app shell ships header/nav/main but NO footer landmark (the public
// shells do) — measured r415; do not force an app-shell footer.
expect.soft({ main: m.landmarks.main, nav: m.landmarks.nav, header: m.landmarks.header })
          .toEqual({ main: true, nav: true, header: true });
    expect.soft(m.unnamed, 'unnamed focusables').toBe(0);
    expect.soft(m.sw, 'horizontal overflow').toBeLessThanOrEqual(m.cw + 1);
  });
});

const ROLE_SURFACES: Array<{ role: E2eRole; route: string }> = [
  { role: 'TEACHER', route: '/teacher/dashboard' },
  { role: 'ADMIN', route: '/admin/dashboard' },
  { role: 'QUALITY', route: '/quality/dashboard' },
  { role: 'OWNER', route: '/owner/dashboard' },
];
for (const { role, route } of ROLE_SURFACES) {
  test.describe(`r415 · ${role.toLowerCase()} dashboard baseline at 1280`, () => {
    test.use({ e2eRole: role });
    test(`${role.toLowerCase()} dashboard holds landmarks/names/no-overflow`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'load' });
      const m = await measure(page, 1280);
      // The app shell ships header/nav/main but NO footer landmark (the public
// shells do) — measured r415; do not force an app-shell footer.
expect.soft({ main: m.landmarks.main, nav: m.landmarks.nav, header: m.landmarks.header })
          .toEqual({ main: true, nav: true, header: true });
      expect.soft(m.unnamed, 'unnamed focusables').toBe(0);
      expect.soft(m.sw, 'horizontal overflow').toBeLessThanOrEqual(m.cw + 1);
    });
  });
}
