#!/usr/bin/env tsx
/**
 * r387 probe: ambient loops pause while the shell scroller moves and resume
 * in place. Reports per selector: running at rest, paused during scroll,
 * running after, and the animation currentTime at each stage (a reset would
 * show currentTime near 0 after resume).
 * Usage: ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r387/anim-resume-probe.ts --route /owner/dashboard --sel '.owner-live-pulse,.owner-health-dot.green' --widths 390,1440 --themes light,dark --out /tmp/x
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';
const arg = (n: string, d = '') => { const i = process.argv.indexOf('--' + n); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const route = arg('route'); const sel = arg('sel'); const OUT = arg('out', '/tmp/r387-anim');
const role = route.startsWith('/owner') ? 'OWNER' : route.startsWith('/institution') ? 'ADMIN' : route.startsWith('/admin') ? 'ADMIN' : route.startsWith('/quality') ? 'QUALITY' : route.startsWith('/teacher') ? 'TEACHER' : 'STUDENT';
const probe = `(sel) => { const out = []; for (const el of document.querySelectorAll(sel)) { for (const pe of [null, '::after']) { const as = el.getAnimations({ subtree: false }).filter(a => a.effect && (a.effect.pseudoElement||null) === pe); for (const a of as) out.push({ el: el.className.toString().slice(0,40)+(pe||''), state: a.playState, t: Math.round(Number(a.currentTime)) }); } } return out.slice(0,6); }`;
(async () => {
  mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const width of arg('widths', '390,1440').split(',').map(Number)) for (const theme of arg('themes', 'light,dark').split(',')) {
    const ctx = await b.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, colorScheme: theme as 'light'|'dark', extraHTTPHeaders: { 'Accept-Language': 'ar' } });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} (window as any).__name = (f: unknown) => f; });
    const user = ROLE_USERS[role as keyof typeof ROLE_USERS];
    await seedSession(ctx, user, { theme, selectedInstitution: role === 'ADMIN' });
    await installMockApi(ctx, { sessionUser: user, selectedInstitution: role === 'ADMIN', routes: standardRoutes() });
    const page = await ctx.newPage();
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
    const rest1 = await page.evaluate(`(${probe})(${JSON.stringify(sel)})`);
    await page.screenshot({ path: `${OUT}/${width}-${theme}-rest-a.png` });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${width}-${theme}-rest-b.png` });
    // scroll the shell scroller continuously, sample mid-scroll
    const during = await page.evaluate(`(async () => { const sc = document.querySelector('.content') || document.scrollingElement; let n = 0; const id = setInterval(() => { sc.scrollTop += 40; n++; }, 16); await new Promise(r => setTimeout(r, 120)); const cls = (document.querySelector('.content')||document.body).classList.contains('is-scrolling'); const s = (${probe})(${JSON.stringify(sel)}); window.__scrollId = id; return { cls, s, max: sc.scrollHeight - sc.clientHeight }; })()`);
    await page.evaluate(`clearInterval(window.__scrollId)`);
    await page.waitForTimeout(400);
    const after1 = await page.evaluate(`(${probe})(${JSON.stringify(sel)})`);
    await page.evaluate(`(document.querySelector('.content')||document.scrollingElement).scrollTop = 0`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${width}-${theme}-resume-a.png` });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${width}-${theme}-resume-b.png` });
    console.log(JSON.stringify({ width, theme, rest: rest1, during, after: after1 }));
    await ctx.close();
  }
  await b.close();
})();
