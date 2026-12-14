/* owner-axe.e2e.ts — F5 axe scan of the owner surface (hermetic, OWNER role). */
import { test, expect } from './fixtures/e2e';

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

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

const THEMES = ['light', 'dark'] as const;

for (const theme of THEMES) {
  for (const vp of VIEWPORTS) {
    for (const route of OWNER_ROUTES) {
      test(`axe clean (${theme} ${vp.width}): ${route}`, async ({ page }) => {
        await page.addInitScript((t) => {
          try { localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: t, modeUpdatedAt: 0 }, version: 2 })); } catch {}
        }, theme);
        await page.setViewportSize(vp);
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1500);
        await page.addScriptTag({ path: '../node_modules/axe-core/axe.min.js' });
        const results = await page.evaluate(async () => {
          // @ts-ignore
          return await (window as any).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
        });
        const violations = (results as any).violations || [];
        const serious = violations.filter((v: any) => v.impact === 'critical' || v.impact === 'serious');
        if (serious.length) {
          console.log('AXE VIOLATIONS', theme, vp.width, route, JSON.stringify(serious.map((v: any) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))));
        }
        expect(serious).toEqual([]);
      });
    }
  }
}
