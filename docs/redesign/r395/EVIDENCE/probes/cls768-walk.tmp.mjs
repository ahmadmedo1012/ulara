import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const repo = '/home/rh2011/wt/r395-A';
const INIT_SRC = readFileSync(resolve(repo, 'docs/redesign/r376/init-page.js'), 'utf8');
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const { ROLE_USERS, installMockApi, seedSession } = { ROLE_USERS: apiMod.STUDENT_USER ? apiMod : mockMod, installMockApi: mockMod.installMockApi, seedSession: mockMod.seedSession };
// capture shift sources while the CLS observer runs
const INIT2 = INIT_SRC + `
(function(){
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__shiftSrc = window.__shiftSrc || [];
        for (const s of (e.sources || [])) {
          const n = s.node;
          window.__shiftSrc.push({
            tag: n.tagName, cls: (typeof n.className === 'string' ? n.className : '').slice(0,80),
            prev: JSON.stringify(s.previousRect), cur: JSON.stringify(s.currentRect),
          });
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
})();`;
const browser = await chromium.launch();
const W = Number(process.argv[2] || 768), H = Number(process.argv[3] || 1024);
for (const dark of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, locale: 'ar-LY', colorScheme: dark ? 'dark' : 'light' });
  await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
  await seedSession(ctx, ROLE_USERS.STUDENT, { theme: dark ? 'dark' : 'light' });
  await ctx.addInitScript({ content: INIT2 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:5321/student/dashboard', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(250);
  // the sweep's scrollWalk: step the REAL scroller by 800px, then back to 0
  const h = await page.evaluate('(document.querySelector(".has-shell .content") || document.querySelector(".content") || document.documentElement).scrollHeight');
  for (let y = 0; y < h; y += 800) {
    await page.evaluate(`(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = ${y}; else window.scrollTo(0, ${y}); })()`);
    await page.waitForTimeout(30);
  }
  await page.evaluate("(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = 0; else window.scrollTo(0, 0); })()");
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({ cls: window.__r376cls, src: (window.__shiftSrc || []).slice(0, 14) }));
  console.log(dark ? 'DARK' : 'LIGHT', `@${W}`, 'cls:', r.cls);
  const seen = new Set();
  for (const s of r.src) {
    const key = s.tag + s.cls;
    if (seen.has(key)) continue; seen.add(key);
    console.log('  ', s.tag, s.cls, '\n    prev', s.prev, '\n    cur ', s.cur);
  }
  await ctx.close();
}
await browser.close();
