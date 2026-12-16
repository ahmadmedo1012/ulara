import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
async function check(theme, url, selFn, label) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme, reducedMotion: 'no-preference' });
  const user = url.includes('student') ? STUDENT_USER : null;
  await installMockApi(ctx, { sessionUser: user });
  await seedSession(ctx, user, { theme });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:4173${url}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  const out = await page.evaluate(selFn);
  console.log(label, theme, JSON.stringify(out));
  await ctx.close();
}
const lum = (r,g,b) => { const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
const cr = (a,b) => { const x=lum(...a),y=lum(...b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
const parse = (s) => { const m=/rgba?\(([^)]+)\)/.exec(s); const p=m[1].split(',').map(Number); return [p[0],p[1],p[2]]; };

await check('light', '/student/dashboard', () => {
  const bdi = [...document.querySelectorAll('bdi')].find(b=>/ديسمبر|يناير/.test(b.textContent??''));
  const meta = bdi?.closest('.pf-page-meta');
  return { theme: document.documentElement.dataset.theme,
    meta: meta ? getComputedStyle(meta).color : null,
    headerBg: meta ? getComputedStyle(meta.closest('.pf-page-header')).backgroundColor : null };
}, 'DASH');

for (const theme of ['light','dark']) {
  await check(theme, '/login', () => {
    const a = document.querySelector('.auth-register-link');
    return { link: a ? getComputedStyle(a).color : null, bg: a ? getComputedStyle(a.closest('.auth-card') ?? a.parentElement).backgroundColor : null };
  }, 'AUTH');
}
await browser.close();
