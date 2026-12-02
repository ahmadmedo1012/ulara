// fx-shot.mjs: Firefox viewport screenshots (clip eyes) - --base --role --routes --widths --out
import { firefox } from 'playwright';
const a = process.argv.slice(2);
const get = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const base = get('base'); const role = get('role', '');
const widths = get('widths', '390,1440').split(',').map(Number);
const themes = get('themes', 'light').split(',');
const out = get('out', '/tmp/fx-shots');
const ri = a.indexOf('--routes'); const routes = [];
if (ri >= 0) for (let k = ri + 1; k < a.length && !a[k].startsWith('--'); k++) routes.push(a[k]);
const mt = await import('../../../frontend/tests/e2e/fixtures/mock-transport.ts');
const fx = await import('../../../frontend/tests/e2e/fixtures/api-fixtures.ts');
const br = await firefox.launch();
for (const route of routes) for (const w of widths) for (const theme of themes) {
  const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, colorScheme: theme });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  if (role) { const user = fx.ROLE_USERS[role]; await mt.seedSession(ctx, user, { theme }); await mt.installMockApi(ctx, { sessionUser: user, routes: mt.standardRoutes() }); }
  else { await mt.seedSession(ctx, null, { theme }); await mt.installMockApi(ctx, { sessionUser: null, routes: mt.standardRoutes() }); }
  const p = await ctx.newPage();
  await p.goto(base + route, { waitUntil: 'load' }).catch(() => {});
  await p.waitForTimeout(3500);
  const slug = route === '/' ? 'home' : route.replaceAll('/', '-').slice(1);
  await p.screenshot({ path: `${out}/${slug}-${w}-${theme}-top.png` });
  await p.evaluate(() => scrollTo(0, Math.round((document.documentElement.scrollHeight - innerHeight) / 2)));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/${slug}-${w}-${theme}-mid.png` });
  console.log(slug, w, theme, 'ok');
  await ctx.close();
}
await br.close();
