// scroll-perf-gecko.mjs: relative check in Firefox (no CDP: rAF delta sampler + mouse wheel, no CPU throttle).
// usage: node scroll-perf-gecko.mjs --base http://127.0.0.1:4173 --routes / /about --px 5000
import { firefox } from 'playwright';
const a = process.argv.slice(2);
const get = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const base = get('base', 'http://127.0.0.1:4173');
const px = +get('px', 5000);
const ri = a.indexOf('--routes'); const routes = [];
if (ri >= 0) for (let k = ri + 1; k < a.length && !a[k].startsWith('--'); k++) routes.push(a[k]);
if (!routes.length) routes.push('/');
const pct = (arr, p) => { const s = [...arr].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
const br = await firefox.launch();
const role = get('role', '');
let mt = null, fx = null;
if (role) { mt = await import('../../../frontend/tests/e2e/fixtures/mock-transport.ts'); fx = await import('../../../frontend/tests/e2e/fixtures/api-fixtures.ts'); }
for (const route of routes) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 915 } });
  if (role) { const user = fx.ROLE_USERS[role]; await mt.seedSession(ctx, user, { theme: 'light' }); await mt.installMockApi(ctx, { sessionUser: user, routes: mt.standardRoutes() }); }
  if (get('stub', '')) { const [glob, file] = get('stub', '').split('='); const body = (await import('node:fs')).readFileSync(file, 'utf8'); await ctx.route(glob, r => r.fulfill({ status: 200, contentType: 'application/json', body })); }
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} window.__f = []; window.__run = false; let l = 0; const t = x => { if (window.__run && l) window.__f.push(x - l); l = x; requestAnimationFrame(t); }; requestAnimationFrame(t); });
  await page.goto(base + route, { waitUntil: 'load' }); if (get('css', '')) await page.addStyleTag({ content: get('css', '') }); await page.waitForTimeout(+get('settle', 3000));
  if (get('exam-start', '')) { const qs = Array.from({ length: 30 }, (_, i) => ({ id: 'q' + i, type: 'MCQ', prompt: 'سؤال رقم ' + (i + 1), choices: ['أ', 'ب', 'ج', 'د'], points: 2 })); await ctx.route('**/api/v1/exams/templates/*/start', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { attemptId: 'att_perf', expiresAt: new Date(Date.now() + 3600e3).toISOString(), durationMin: 60, title: 'اختبار', questions: qs } }) })); }
  if (get('click', '')) { await page.click(get('click', '')).catch(() => {}); await page.waitForTimeout(1500); }
  await page.mouse.move(200, 500);
  await page.evaluate(() => { window.__f = []; window.__run = true; });
  for (let y = 0; y < px; y += 60) { await page.mouse.wheel(0, 60); await page.waitForTimeout(16); }
  const f = await page.evaluate(() => { window.__run = false; return window.__f; });
  const per = px / 1000;
  console.log(JSON.stringify({ browser: 'firefox', route, px, frames: f.length, p50: +pct(f, .5).toFixed(1), p95: +pct(f, .95).toFixed(1), gt20_per1000: +(f.filter(x => x > 20).length / per).toFixed(2), gt50_per1000: +(f.filter(x => x > 50).length / per).toFixed(2) }));
  await ctx.close();
}
await br.close();
