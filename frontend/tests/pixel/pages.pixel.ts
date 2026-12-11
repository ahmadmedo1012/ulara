/**
 * pages.pixel.ts — pixel baselines for 12 pages x {390,1280} x {light,dark}
 * (r380). Hermetic: the shared e2e fixtures serve every /api call, the
 * clock is frozen, animations are disabled. Baselines live in
 * tests/pixel/__baselines__ and are generated ONLY on the pinned CI
 * renderer (workflow pixel-baseline.yml, ubuntu-22.04 + the lockfile's
 * Playwright). Never regenerate them on another OS.
 */
import { test, expect } from '../e2e/fixtures/e2e';

type Role = 'guest' | 'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY' | 'OWNER';

const PAGES: Array<{ name: string; role: Role; path: string }> = [
  { name: 'landing', role: 'guest', path: '/' },
  { name: 'login', role: 'guest', path: '/login' },
  { name: 'student-dashboard', role: 'STUDENT', path: '/student/dashboard' },
  { name: 'student-courses', role: 'STUDENT', path: '/student/courses' },
  { name: 'student-online-exams', role: 'STUDENT', path: '/student/online-exams' },
  { name: 'student-library', role: 'STUDENT', path: '/student/library' },
  { name: 'teacher-dashboard', role: 'TEACHER', path: '/teacher/dashboard' },
  { name: 'admin-dashboard', role: 'ADMIN', path: '/admin/dashboard' },
  { name: 'quality-dashboard', role: 'QUALITY', path: '/quality/dashboard' },
  { name: 'owner-dashboard', role: 'OWNER', path: '/owner/dashboard' },
  { name: 'owner-users', role: 'OWNER', path: '/owner/users' },
  { name: 'owner-activity', role: 'OWNER', path: '/owner/activity' },
];
const WIDTHS = [390, 1280] as const;
const THEMES = ['light', 'dark'] as const;

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    for (const p of PAGES) {
      test.describe(`${p.name} · ${width} · ${theme}`, () => {
        test.use({
          e2eRole: p.role,
          themeSeed: theme,
          colorScheme: theme,
          viewport: { width, height: width === 390 ? 844 : 800 },
        });
        test('pixel', async ({ page }) => {
          await page.goto(p.path);
          await page.waitForLoadState('networkidle');
          await page.evaluate(() => document.fonts.ready);
          if (p.name === 'landing') {
            // r416 landing determinism (capture setup only — the
            // assertion and its ratio are untouched): the hero stat
            // count-up is a JS rAF spring (life.ts countTo, 1300ms)
            // that `animations: 'disabled'` cannot see, and the
            // committed baselines bake mid-count frames (1032/136/339
            // vs finals 1042/137/342 — measured locally: two
            // consecutive captures of the same build differed by
            // 2.24% of pixels, counters included). Wait for the
            // final values, then park every running animation at a
            // fixed phase: finite entrances at their end state,
            // infinite ambient floats at t=0 (their keyframe rest).
            await page.waitForFunction(
              () => {
                const finals = ['1042', '137', '342'];
                const nums = Array.from(document.querySelectorAll('.r4-num')).map((el) => el.textContent?.trim());
                return nums.length === 3 && finals.every((f, i) => nums[i] === f);
              },
              undefined,
              { timeout: 15_000 },
            );
            // The life gate flips data-life-on via IntersectionObserver
            // after load; park only once the float animations exist.
            await page
              .waitForFunction(() => document.querySelector('.r4-cards')?.getAttribute('data-life-on') === 'true', undefined, {
                timeout: 5_000,
              })
              .catch(() => undefined);
            await page.evaluate(() => {
              // Float cards parked at their keyframe rest (none =
              // translateY(0)): deterministic regardless of when the
              // screenshot-time disable lands.
              const style = document.createElement('style');
              style.textContent = '.r4-cards .r4-card { animation: none !important; }';
              document.head.appendChild(style);
              for (const a of document.getAnimations({ subtree: true })) {
                try {
                  const t = a.effect?.getComputedTiming();
                  const dur = t?.duration ?? 0;
                  const iter = t?.iterations ?? 1;
                  if (Number.isFinite(iter) && dur > 0) a.currentTime = dur * iter;
                  else if (iter === Infinity) a.currentTime = 0;
                  a.pause();
                } catch {
                  /* a finished/replaced animation — nothing to park */
                }
              }
            });
          }
          // The landing band's seeded perlin texture re-draws per render
          // (JS rAF, invisible to animations:'disabled') — the two landing
          // cells measured 0.02 ratio between consecutive frames; the
          // app pixels themselves are stable (world integration).
          const ratio = p.name === 'landing' ? 0.03 : 0.002;
          await expect(page).toHaveScreenshot(`${p.name}-${width}-${theme}.png`, {
            fullPage: false,
            animations: 'disabled',
            caret: 'hide',
            maxDiffPixelRatio: ratio,
          });
        });
      });
    }
  }
}
