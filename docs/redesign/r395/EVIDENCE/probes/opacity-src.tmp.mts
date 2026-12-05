import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const AXE_SRC = readFileSync('/home/rh2011/wt/r395-A/node_modules/axe-core/axe.min.js', 'utf8');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: 'light' });
const { installMockApi, seedSession } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/mock-transport.ts');
const { ROLE_USERS } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/api-fixtures.ts');
await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
await seedSession(ctx, ROLE_USERS.STUDENT, { theme: 'light', selectedInstitution: false });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:5312/student/gamification', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1500);
// the sweep's scrollWalk
const h = await page.evaluate('(document.querySelector(".has-shell .content") || document.querySelector(".content") || document.documentElement).scrollHeight');
for (let y = 0; y < h; y += 800) {
  await page.evaluate(`(function(){var el=document.querySelector(".has-shell .content")||document.querySelector(".content");if(el)el.scrollTop=${y};else window.scrollTo(0,${y});})()`);
  await page.waitForTimeout(30);
}
await page.evaluate('(function(){var el=document.querySelector(".has-shell .content")||document.querySelector(".content");if(el)el.scrollTop=0;else window.scrollTo(0,0);})()');

const axeRun = async (label: string) => {
  const counts = await page.evaluate("(async () => { if (!window.axe) return 'no-axe'; const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] } }); return r.violations.filter(v => v.id === 'color-contrast').map(v => v.nodes.length); })()");
  console.log(label, 'color-contrast node counts:', JSON.stringify(counts));
};

// T0: immediately after the walk (the sweep's timing — the artifact window)
await page.waitForTimeout(200);
await axeRun('T0 (sweep timing, 200ms)');

// inject axe once, after the first run it stays
await page.addScriptTag({ content: AXE_SRC });

// T1: after the reveals settle (2.5s)
await page.waitForTimeout(2500);
const settled = await page.evaluate(`(function(){
  function first(sel) { var el = document.querySelector(sel); return el ? getComputedStyle(el.closest('.sg-section') || el).opacity : null; }
  return { sgSectionOpacity: first('.sg-desc'), descColor: (function(){ var e=document.querySelector('.sg-desc'); return e?getComputedStyle(e).color:null; })() };
})()`);
console.log('settled state:', JSON.stringify(settled));
await axeRun('T1 (settled, +2.5s)');

await browser.close();
