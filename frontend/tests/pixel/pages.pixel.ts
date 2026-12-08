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
