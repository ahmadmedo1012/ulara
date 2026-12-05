import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const AXE_SRC = readFileSync('/home/rh2011/wt/r395-A/node_modules/axe-core/axe.min.js', 'utf8');
const { installMockApi, seedSession } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/mock-transport.ts');
const { ROLE_USERS } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: 'light' });
await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
await seedSession(ctx, ROLE_USERS.STUDENT, { theme: 'light', selectedInstitution: false });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:5312/student/gamification', { waitUntil: 'networkidle', timeout: 30000 });
const h = await page.evaluate('(document.querySelector(".has-shell .content") || document.querySelector(".content") || document.documentElement).scrollHeight');
for (let y = 0; y < h; y += 800) {
  await page.evaluate(`(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = ${y}; else window.scrollTo(0, ${y}); })()`);
  await page.waitForTimeout(30);
}
await page.evaluate("(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = 0; else window.scrollTo(0, 0); })()");
await page.waitForTimeout(200);
await page.addScriptTag({ content: AXE_SRC });
console.log('URL:', page.url());
const res = await page.evaluate(`(async () => {
  const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] } });
  return r.violations.filter(v => v.id === 'color-contrast').map(v => ({
    help: v.help,
    nodes: v.nodes.slice(0, 20).map(n => ({
      target: n.target.join(' '),
      cls: n.target.join(' ').slice(-80),
      summary: n.any[0] ? n.any[0].message : '',
      html: n.html.slice(0, 160),
    })),
  }));
})()`);
console.log('violations of interest:', res.length);
for (const v of res) {
  console.log('==', v.help, '-', v.nodes.length, 'nodes');
  const seen = new Set();
  for (const n of v.nodes) {
    const key = n.summary.slice(0, 80);
    if (seen.has(key)) continue; seen.add(key);
    console.log(' cls:', n.cls);
    console.log(' msg:', n.summary.slice(0, 200));
    console.log(' html:', n.html);
  }
}
await browser.close();
