#!/usr/bin/env tsx
/** r387 probe: viewport-true screenshot at an exact scroll offset + the
 * section-level boxes around it. Eyes-first companion to capture.ts
 * (fullPage shots lie about pinned/scroll-driven sections; this shows
 * what the user actually sees at that seat).
 * Usage: npx tsx docs/redesign/r387/shot-at.ts --route / --y 1300 --width 390 --theme light --out /downloads/x.png --boxes
 */
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const arg = (n: string, d = '') => { const i = process.argv.indexOf('--' + n); return i >= 0 ? process.argv[i + 1] : d; };
const route = arg('route', '/');
const y = Number(arg('y', '0'));
const width = Number(arg('width', '390'));
const theme = arg('theme', 'light');
const out = arg('out', '/tmp/shot-at.png');
const role = route.startsWith('/student') ? 'STUDENT' : route.startsWith('/teacher') ? 'TEACHER' : route.startsWith('/admin') || route.startsWith('/institution') ? 'ADMIN' : route.startsWith('/quality') ? 'QUALITY' : route.startsWith('/owner') ? 'OWNER' : 'PUBLIC';

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, colorScheme: theme as 'light' | 'dark', extraHTTPHeaders: { 'Accept-Language': 'ar' } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch { /* */ } (window as unknown as { __name: (f: unknown) => unknown }).__name = (f) => f; });
  const user = role === 'PUBLIC' ? null : ROLE_USERS[role as keyof typeof ROLE_USERS];
  await seedSession(ctx, user, { theme, selectedInstitution: role === 'ADMIN' });
  await installMockApi(ctx, { sessionUser: user, selectedInstitution: role === 'ADMIN' });
  const p = await ctx.newPage();
  await p.goto((process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173') + route, { waitUntil: 'domcontentloaded' });
  await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2200);
  // settle reveals up to the seat
  await p.evaluate(`(async () => { const step = Math.floor(window.innerHeight * 0.7); for (let yy = 0; yy <= ${y}; yy += step) { window.scrollTo(0, yy); await new Promise(r => setTimeout(r, 70)); } })()`);
  await p.evaluate(`window.scrollTo(0, ${y})`);
  await p.waitForTimeout(Number(arg('settle', '900')));
  if (process.argv.includes('--boxes')) {
    const boxes = await p.evaluate(`(() => {
      const out = [];
      for (const el of document.querySelectorAll('section, [class*=band], [class*=stage], [class*=marquee], [class*=tick], header, footer, main > *')) {
        const r = el.getBoundingClientRect();
        const top = Math.round(r.top + window.scrollY);
        if (top < window.scrollY + window.innerHeight * 2 && top + r.height > window.scrollY - 400 && r.height > 30) {
          out.push({ cls: String(el.className?.baseVal ?? el.className).slice(0, 80), top, h: Math.round(r.height) });
        }
      }
      return out;
    })()`);
    console.log(JSON.stringify(boxes));
  }
  await p.screenshot({ path: out });
  console.log('[shot-at]', route, 'y=' + y, '->', out);
  await b.close();
})().catch((e) => { console.error('INFRA:', e?.message ?? e); process.exit(2); });
