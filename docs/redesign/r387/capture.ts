#!/usr/bin/env tsx
/**
 * r387 eyes-first CAPTURE — full-page screenshots per route x width x theme,
 * DB-less over the e2e mock transport (same serving contract as the P4
 * sweep: attach to an ALREADY-RUNNING `vite preview` on :4173).
 *
 * Usage (repo root):
 *   npx tsx docs/redesign/r387/capture.ts --routes /,/help --widths 390,1440 --themes light,dark --out /tmp/r387-shots
 *   npx tsx docs/redesign/r387/capture.ts --lane STUDENT --widths 390
 * Flags: --routes csv | --lane PUBLIC|STUDENT|TEACHER|ADMIN|QUALITY|OWNER
 *        --widths csv (default 390,1440) --themes csv (default light,dark)
 *        --out dir (default /tmp/r387-shots) --viewport (viewport-only shot
 *        instead of full-page) --settle ms (default 1200)
 *        --sets csv clean,stress (default clean) — stress swaps the mock
 *        route table for stressRoutes(); filenames gain a -stress suffix
 *        --click tabName (click the first tab with that name before the shot)
 *        --seats (viewport-true sweep: scroll in viewport steps and shoot
 *        every seat; fires reveals naturally and stays truthful through
 *        pinned scroll stages where fullPage mis-renders)
 * Output: <out>/<route-slug>-<width>-<theme>.png + a manifest.json row per
 * shot (route, width, theme, file, page title, scrollHeight).
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { stressRoutes } from '../../../frontend/tests/e2e/fixtures/stress-fixtures';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

/** Same mapping as scripts/audit/p4/sweep.ts roleFor (r358). */
function roleFor(path: string): string {
  if (path.startsWith('/student')) return 'STUDENT';
  if (path.startsWith('/teacher')) return 'TEACHER';
  if (path.startsWith('/admin')) return 'ADMIN';
  if (path.startsWith('/quality')) return 'QUALITY';
  if (path.startsWith('/owner')) return 'OWNER';
  if (path.startsWith('/institution')) return 'ADMIN';
  if (['training', 'achievements', 'community', 'competitions', 'vision', 'document'].some((p) => path === `/${p}` || path.startsWith(`/${p}/`))) return 'STUDENT';
  if (path === '/settings') return 'STUDENT';
  return 'PUBLIC';
}

const arg = (name: string, dflt = '') => {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
};
const has = (name: string) => process.argv.includes('--' + name);

const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const WIDTHS = arg('widths', '390,1440').split(',').map(Number);
const THEMES = arg('themes', 'light,dark').split(',');
const OUT = arg('out', '/tmp/r387-shots');
const SEATS = has('seats');
const FULL = !has('viewport') && !SEATS;
const SETTLE = Number(arg('settle', '1200'));
const SETS = arg('sets', 'clean').split(',');
const CLICK = arg('click');

const lane = arg('lane').toUpperCase();
let routes: { route: string; role: string }[];
const wanted = arg('routes', '/').split(',');
routes = wanted.map((w) => ({ route: w, role: roleFor(w) }));
if (lane) routes = routes.filter((r) => r.role === lane);

const slug = (r: string) => (r === '/' ? 'home' : r.replace(/^\//, '').replace(/[\/:?#]/g, '-'));

(async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const manifest: Record<string, unknown>[] = [];
  for (const { route, role } of routes) {
    for (const width of WIDTHS) {
      for (const theme of THEMES) {
       for (const set of SETS) {
        const stress = set === 'stress';
        const ctx = await browser.newContext({
          viewport: { width, height: width < 500 ? 844 : 900 },
          colorScheme: theme as 'light' | 'dark',
          extraHTTPHeaders: { 'Accept-Language': 'ar' },
          // --touch: emulate a coarse-pointer device (matches @media (pointer: coarse),
          // e.g. the r387 nav that swaps per-frame backdrop-blur for a solid veil).
          ...(has('touch') ? { hasTouch: true, isMobile: width < 500 } : {}),
        });
        await ctx.addInitScript(() => {
          try {
            sessionStorage.setItem('ulara-intro-skip', '1');
          } catch { /* storage denied */ }
          (window as unknown as { __name: (f: unknown) => unknown }).__name = function (f: unknown) { return f; };
        });
        const user = role === 'PUBLIC' ? null : ROLE_USERS[role as keyof typeof ROLE_USERS] ?? null;
        await seedSession(ctx, user, { theme, selectedInstitution: role === 'ADMIN' });
        await installMockApi(ctx, {
          sessionUser: user,
          selectedInstitution: role === 'ADMIN',
          routes: stress ? stressRoutes() : standardRoutes(),
        });
        const page = await ctx.newPage();
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 120)));
        await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
        await page.waitForFunction(
          `(() => { const l = document.querySelector('[data-preloader], .pl-');
             if (!l) return true; const cs = getComputedStyle(l);
             return cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0; })()`,
          undefined,
          { timeout: 8000 },
        ).catch(() => {});
        if (CLICK) {
          await page.getByRole('tab', { name: CLICK }).first().click({ timeout: 8000 }).catch(() => {});
          await page.waitForTimeout(600);
        }
        // Settle scroll-linked reveals BEFORE the shot: step through the
        // page so IntersectionObserver/scroll-timeline reveals run, then
        // return to top. Without this a fullPage capture reads unrevealed
        // sections as empty bands (false positives in the eyes pass).
        // App-shell routes scroll INSIDE .content (layout.css wave 7-b),
        // not the window — step that scroller when it is the scrollable one.
        await page.evaluate(`(async () => {
          const sc = document.querySelector('.content');
          const useEl = sc && sc.scrollHeight > sc.clientHeight + 100
            && document.documentElement.scrollHeight <= window.innerHeight + 100;
          const view = useEl ? sc.clientHeight : window.innerHeight;
          const total = useEl ? sc.scrollHeight : document.documentElement.scrollHeight;
          const step = Math.max(400, Math.floor(view * 0.7));
          for (let y = 0; y <= total; y += step) {
            if (useEl) sc.scrollTop = y; else window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 90));
          }
          if (useEl) sc.scrollTop = 0; else window.scrollTo(0, 0);
        })()`);
        await page.waitForTimeout(SETTLE);
        if (SEATS) {
          // Viewport-true seat sweep: scroll in viewport steps, shoot each
          // seat as a visitor would see it. Reveals fire on the way down.
          // Shell routes: .content is the real scroller (window is pinned
          // to 100dvh); step its scrollTop instead of the window.
          const seatInfo = await page.evaluate(`(() => {
            const sc = document.querySelector('.content');
            if (sc && sc.scrollHeight > sc.clientHeight + 100
                && document.documentElement.scrollHeight <= window.innerHeight + 100) {
              return { shell: true, total: sc.scrollHeight, view: sc.clientHeight };
            }
            return { shell: false, total: document.documentElement.scrollHeight, view: window.innerHeight };
          })()`);
          const n = Math.max(1, Math.ceil(seatInfo.total / (seatInfo.view as number)));
          for (let i = 0; i < n; i++) {
            if (seatInfo.shell) {
              await page.evaluate(`document.querySelector('.content').scrollTop = ${i * (seatInfo.view as number)}`);
            } else {
              await page.evaluate(`window.scrollTo(0, ${i * (seatInfo.view as number)})`);
            }
            await page.waitForTimeout(350);
            const file = `${slug(route)}-${width}-${theme}${stress ? '-stress' : ''}-seat-${String(i).padStart(2, '0')}.png`;
            await page.screenshot({ path: join(OUT, file) });
          }
          manifest.push({
            route, width, theme, set, seats: n,
            title: await page.title(),
            scrollHeight: seatInfo.total,
            pageErrors: errors,
          });
        } else {
          const file = `${slug(route)}-${width}-${theme}${stress ? '-stress' : ''}.png`;
          await page.screenshot({ path: join(OUT, file), fullPage: FULL });
          manifest.push({
            route, width, theme, set, file,
            title: await page.title(),
            scrollHeight: await page.evaluate('document.documentElement.scrollHeight'),
            pageErrors: errors,
          });
        }
        await ctx.close();
        process.stdout.write(`[shot] ${route} @${width}/${theme}/${set}\n`);
       }
      }
    }
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await browser.close();
  console.log(`[capture] ${manifest.length} shots -> ${OUT}`);
})().catch((e) => {
  console.error('[capture] INFRA:', e?.message ?? e);
  process.exit(2);
});
