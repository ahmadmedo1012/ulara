import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from './fixtures/e2e';
import { LECTURE_ID } from './fixtures/api-fixtures';

const output = process.env.R397_CAPTURE_DIR;

type CaptureSurface = {
  role: 'guest' | 'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY' | 'OWNER';
  pages: readonly (readonly [name: string, route: string])[];
};

const surfaces: CaptureSurface[] = [
  {
    role: 'guest' as const,
    pages: [
      ['auth', '/auth'],
      ['register', '/auth/register'],
      ['about', '/about'],
      ['help', '/help'],
      ['privacy', '/privacy'],
      ['not-found', '/404'],
      ['forbidden', '/403'],
      /* r403: the face of the product was missing from its own capture
         instrument — the atlas could not show the landing at all. */
      ['landing', '/'],
      ['colleges', '/colleges'],
      ['faq', '/faq'],
    ],
  },
  {
    role: 'STUDENT' as const,
    pages: [
      ['student-dashboard', '/student/dashboard'],
      ['student-matrix', '/student/matrix'],
      ['student-courses', '/student/courses'],
      ['student-path', '/training'],
      ['student-player', `/student/lectures/${LECTURE_ID}`],
      ['student-exams', '/student/online-exams'],
    ],
  },
  {
    role: 'TEACHER' as const,
    pages: [
      ['teacher-dashboard', '/teacher/dashboard'],
      ['teacher-classes', '/teacher/schedule'],
      ['teacher-intelligence', '/teacher/intelligence'],
    ],
  },
  {
    role: 'ADMIN' as const,
    pages: [
      ['admin-dashboard', '/admin/dashboard'],
      ['institutional-overview', '/institution'],
    ],
  },
  {
    role: 'QUALITY' as const,
    pages: [['quality-dashboard', '/quality/dashboard']],
  },
  {
    role: 'OWNER' as const,
    pages: [
      ['owner-dashboard', '/owner/dashboard'],
      ['owner-education', '/owner/education'],
    ],
  },
];

for (const viewport of [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const surface of surfaces) {
      test.describe(`r397 app capture — ${viewport.name} ${theme} ${surface.role}`, () => {
        test.use({
          e2eRole: surface.role,
          themeSeed: theme,
          viewport: { width: viewport.width, height: viewport.height },
        });

        test.skip(!output, 'Set R397_CAPTURE_DIR to save evidence screenshots.');
        test.setTimeout(300_000);

        test('captures app-facing routes without horizontal overflow', async ({ page }) => {
          for (const [name, route] of surface.pages) {
            await page.goto(route);
            await page.locator('body').waitFor({ state: 'visible' });
            await page.locator('h1').first().waitFor({ state: 'visible', timeout: 20_000 });
            await page.evaluate(() =>
              document.fonts.ready.then(
                () => new Promise<void>((resolve) =>
                  requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
                ),
              ),
            );
            await page.waitForTimeout(1_000);

            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(overflow, `${route} overflows at ${viewport.width}px`).toBeLessThanOrEqual(0);

            if (name === 'auth' && viewport.width >= 1000) {
              const columns = await page.locator('.auth-form').evaluate((element) =>
                getComputedStyle(element).gridTemplateColumns.split(' ').length,
              );
              expect(columns, 'desktop sign-in form and demo accounts should sit side by side').toBe(2);
              const cardWidth = await page.locator('.auth-card').evaluate(
                (element) => element.getBoundingClientRect().width,
              );
              expect(cardWidth, 'desktop sign-in card should use the expanded layout width').toBeGreaterThan(800);
            }

            const directory = path.join(output!, surface.role.toLowerCase());
            await mkdir(directory, { recursive: true });
            await page.screenshot({
              path: path.join(directory, `${name}-${viewport.name}-${theme}.png`),
              fullPage: true,
              animations: 'disabled',
            });
          }
        });
      });
    }
  }
}
