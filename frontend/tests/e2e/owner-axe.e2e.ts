/* owner-axe.e2e.ts — F5 axe scan of the owner surface (hermetic, seeded roles).
 *
 * Coverage:
 *   · 16 owner routes × 6 spec breakpoints × light/dark, seeded OWNER.
 *   · 16 owner routes × 3 non-owner roles (STUDENT/TEACHER/QUALITY) light,
 *     which is where the permission-denied surface renders.
 *
 * The scan asserts zero critical/serious WCAG 2 A/AA violations. A role the
 * guard redirects away from /owner is skipped (no owner UI to judge). */
import { test, expect } from './fixtures/e2e';
import { settleAnimations } from './fixtures/settle-animations';

const OWNER_ROUTES = [
  '/owner/dashboard',
  '/owner/users',
  '/owner/activity',
  '/owner/alerts',
  '/owner/ai',
  '/owner/content',
  '/owner/education',
  '/owner/feature-flags',
  '/owner/feedback',
  '/owner/governance',
  '/owner/institutions',
  '/owner/notifications',
  '/owner/realtime',
  '/owner/settings',
  '/owner/stats',
  '/owner/system',
];

/** The six viewports the prompt pins (1440/1024/768/390/360/320). */
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 360, height: 740 },
  { width: 320, height: 568 },
];

const THEMES = ['light', 'dark'] as const;
const FOREIGN_ROLES = ['STUDENT', 'TEACHER', 'QUALITY'] as const;

async function scanSerious(page: import('@playwright/test').Page) {
  await page.addScriptTag({ path: '../node_modules/axe-core/axe.min.js' });
  const results = await page.evaluate(async () => {
    // @ts-ignore — axe is injected above
    return await (window as any).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
  });
  return ((results as any).violations || []).filter(
    (v: any) => v.impact === 'critical' || v.impact === 'serious',
  );
}

for (const theme of THEMES) {
  for (const vp of VIEWPORTS) {
    test.describe(`owner axe ${theme} ${vp.width}`, () => {
      test.use({ e2eRole: 'OWNER', viewport: vp, themeSeed: theme });

      for (const route of OWNER_ROUTES) {
        test(route, async ({ page }) => {
          await page.goto(route, { waitUntil: 'domcontentloaded' });
          // r438: the mount reveal (opacity rises with staggered delays)
          // composites the ink toward the ground while it runs — axe must
          // score the SETTLED surface, never a mid-fade frame (the CI reds
          // on /owner/content|education|institutions at 768 light were the
          // reveal racing the 1200ms wait). The assertions are unchanged.
          await settleAnimations(page);
          const serious = await scanSerious(page);
          if (serious.length) {
            console.log(
              'AXE',
              theme,
              vp.width,
              route,
              JSON.stringify(serious.map((v: any) => ({ id: v.id, nodes: v.nodes.length }))),
            );
          }
          expect(serious).toEqual([]);
        });
      }
    });
  }
}

for (const role of FOREIGN_ROLES) {
  test.describe(`owner axe foreign ${role}`, () => {
    test.use({ e2eRole: role, viewport: { width: 1440, height: 900 }, themeSeed: 'light' });

    for (const route of OWNER_ROUTES) {
      test(route, async ({ page }) => {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await settleAnimations(page);
        if (!page.url().includes('/owner')) test.skip(true, 'guard redirected away from /owner');
        const serious = await scanSerious(page);
        if (serious.length) {
          console.log(
            'AXE-ROLE',
            role,
            route,
            JSON.stringify(serious.map((v: any) => ({ id: v.id, nodes: v.nodes.length }))),
          );
        }
        expect(serious).toEqual([]);
      });
    }
  });
}
