// r395-A probe — dump the exact color-contrast pair the sweep flags on a
// given cell (sweep.impl.mts's path replicated). Scripts only, never PNGs.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const repo = '/home/rh2011/wt/r395-A';
const INIT_SRC = readFileSync(resolve(repo, 'docs/redesign/r376/init-page.js'), 'utf8');
const PROBE_SRC = readFileSync(resolve(repo, 'docs/redesign/r376/probe-page.js'), 'utf8');
const AXE_SRC = readFileSync(resolve(repo, 'node_modules/axe-core/axe.min.js'), 'utf8');

const role = process.env.ROLE ?? 'STUDENT';
const dark = process.env.DARK === '1';
const route = process.env.ROUTE ?? '/student/gamification';
const width = Number(process.env.WIDTH ?? 320);
const base = process.env.BASE ?? 'http://127.0.0.1:5311';

const { ROLE_USERS, installMockApi, seedSession } = await (async () => {
  const t = await import('../../../../frontend/tests/e2e/fixtures/mock-transport.ts');
  const f = await import('../../../../frontend/tests/e2e/fixtures/api-fixtures.ts');
  return { installMockApi: t.installMockApi, seedSession: t.seedSession, ROLE_USERS: f.ROLE_USERS };
})();

const browser = await chromium.launch(process.env.PW_CHROME_CHANNEL === 'bundled' ? {} : { channel: 'chrome' });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: 'ar-LY',
  colorScheme: dark ? 'dark' : 'light',
});
await installMockApi(ctx, { sessionUser: ROLE_USERS[role], selectedInstitution: role === 'ADMIN' });
await seedSession(ctx, ROLE_USERS[role], { theme: dark ? 'dark' : 'light' });
await ctx.addInitScript({ content: INIT_SRC });
const page = await ctx.newPage();
await page.setViewportSize({ width, height: width < 900 ? 844 : 900 });
await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
await page.waitForTimeout(250);
// scrollWalk (same as the sweep)
const h = await page.evaluate(
  `(document.querySelector('.has-shell .content') || document.querySelector('.content') || document.documentElement).scrollHeight`,
);
for (let y = 0; y < h; y += 800) {
  await page.evaluate(`(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = ${y}; else window.scrollTo(0, ${y}); })()`);
  await page.waitForTimeout(30);
}
await page.evaluate(`(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = 0; else window.scrollTo(0, 0); })()`);
await page.waitForTimeout(200);
await page.evaluate(`(${PROBE_SRC})(${width})`);
await page.addScriptTag({ content: AXE_SRC });
const out = await page.evaluate(`(async () => {
  const res = await window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    resultTypes: ['violations'],
  });
  return res.violations.filter(v => v.id === 'color-contrast').map(v => v.nodes.map(n => ({
    target: n.target.join(' '),
    html: n.html.slice(0, 260),
    data: n.any?.[0]?.data,
  })));
})()`);
console.log(JSON.stringify(out, null, 1));
await browser.close();
