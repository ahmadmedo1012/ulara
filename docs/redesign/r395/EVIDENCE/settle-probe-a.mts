// r395-A probe — settled computed colors of the axe-flagged seats after a
// 3s settle budget (the entrance-belt question). Scripts only, never PNGs.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const repo = '/home/rh2011/wt/r395-A';
const INIT_SRC = readFileSync(resolve(repo, 'docs/redesign/r376/init-page.js'), 'utf8');
const { ROLE_USERS, installMockApi, seedSession } = await (async () => {
  const t = await import(repo + '/frontend/tests/e2e/fixtures/mock-transport.ts');
  const f = await import(repo + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
  return { installMockApi: t.installMockApi, seedSession: t.seedSession, ROLE_USERS: f.ROLE_USERS };
})();
const browser = await chromium.launch({});
const ctx = await browser.newContext({ viewport: { width: 320, height: 844 }, locale: 'ar-LY', colorScheme: 'light' });
await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
await seedSession(ctx, ROLE_USERS.STUDENT, { theme: 'light' });
await ctx.addInitScript({ content: INIT_SRC });
const page = await ctx.newPage();
await page.setViewportSize({ width: 320, height: 844 });
await page.goto('http://127.0.0.1:5311/student/gamification', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000); // full settle budget
const out = await page.evaluate(`(() => {
  const read = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    let anc = el; const opacities = [];
    while (anc && anc !== document.body) { opacities.push(Number(getComputedStyle(anc).opacity)); anc = anc.parentElement; }
    return { color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, opacityChain: opacities.slice(0, 6) };
  };
  return {
    sgDesc: read('.sg-desc'),
    tier: read('.g369-progress-tier'),
    label: read('.pf-row-trailing .sg-label'),
  };
})()`);
console.log(JSON.stringify(out, null, 1));
await browser.close();
