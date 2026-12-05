// r395-A capture probe — the round-0 evidence gap: course-detail +
// lecture-player (the core learning loop), desk 1440 + phone 390,
// light/dark. PNGs land in /tmp/r395-reviews/round0b-producer/ —
// NEVER committed.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const repo = '/home/rh2011/wt/r395-A';
const INIT_SRC = readFileSync(resolve(repo, 'docs/redesign/r376/init-page.js'), 'utf8');
const { ROLE_USERS, installMockApi, seedSession } = await (async () => {
  const t = await import(repo + '/frontend/tests/e2e/fixtures/mock-transport.ts');
  const f = await import(repo + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
  return { installMockApi: t.installMockApi, seedSession: t.seedSession, ROLE_USERS: f.ROLE_USERS };
})();
const OUT = '/tmp/r395-reviews/round0b-producer';
mkdirSync(OUT, { recursive: true });
const base = process.env.BASE ?? 'http://127.0.0.1:5311';
const routes = [
  ['course-detail', '/student/courses/offr_e2e_algorithms'],
  ['lecture-player', '/student/lectures/lec_e2e_greedy'],
];
const viewports = [[1440, 900, 'desk'], [390, 844, 'phone']];
const browser = await chromium.launch({});
for (const dark of [false, true]) {
  const theme = dark ? 'dark' : 'light';
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: dark ? 'dark' : 'light' });
  await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
  await seedSession(ctx, ROLE_USERS.STUDENT, { theme: dark ? 'dark' : 'light' });
  await ctx.addInitScript({ content: INIT_SRC });
  for (const [w, h, tag] of viewports) {
    for (const [name, route] of routes) {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(base + route, { waitUntil: 'networkidle', timeout: 30_000 });
      await page.waitForTimeout(2500); // entrance belt settle
      // scrollWalk so every section reveals, then back to top
      const h2 = await page.evaluate(`(document.querySelector('.has-shell .content') || document.querySelector('.content') || document.documentElement).scrollHeight`);
      for (let y = 0; y < h2; y += 700) {
        await page.evaluate(`(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = ${y}; else window.scrollTo(0, ${y}); })()`);
        await page.waitForTimeout(40);
      }
      await page.evaluate(`(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = 0; else window.scrollTo(0, 0); })()`);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/${name}-${tag}-${theme}.png`, fullPage: true });
      await page.close();
    }
  }
  await ctx.close();
}
await browser.close();
console.log('captures done →', OUT);
