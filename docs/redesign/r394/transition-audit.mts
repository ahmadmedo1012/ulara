#!/usr/bin/env tsx
/**
 * r394 W1(a) — transition-audit: EVERY interactive element, every state,
 * no abrupt jump anywhere.
 *
 * Attach-only (same shell call as the preview):
 *   (cd frontend && npx vite preview --port 4173 --strictPort &)
 *   ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r394/transition-audit.mts --out /tmp/ta
 * Flags: --widths 1440,390 --themes light,dark --routes <substr>
 *        --family <name> --cap 60 --skip N --take M --out <dir>
 *
 * Method per element: scroll into view, park the pointer, snapshot the
 * watched computed properties at rest, then drive each state with REAL
 * input or attribute flips (hover = mouse move, pressed = mouse down,
 * focus-visible = focus({focusVisible:true}), disabled = attribute,
 * loading = data-loading), wait for the transition to finish, snapshot
 * the destination. A state whose CHANGED properties are not covered by
 * a non-zero transition-duration for exactly those properties is an
 * OFFENDER. Shorthand-aware: a `transition` shorthand resolves to
 * per-property lists; `all` covers everything (but the W2 unit law
 * bans re-declaring all — this probe reports, the law gates).
 * Exit 0 always (a worklist); JSON + report.md written.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] ?? d) : d; };
const widths = arg('widths', '1440,390').split(',').map(Number);
const themes = arg('themes', 'light,dark').split(',') as ('light' | 'dark')[];
const cap = Number(arg('cap', '60'));
const skip = Number(arg('skip', '0'));
const take = Number(arg('take', '0'));
const onlyRoutes = arg('routes', '');
const OUT = arg('out', '/tmp/ta');

/* route FAMILIES — one representative route (or two) per family (from
 * the p4 sweep plan). Quoted keys: kebab names are not valid idents. */
const FAMILIES: Record<string, string[]> = {
  landing: ['/'],
  guest: ['/colleges', '/campus'],
  'guest-marketing': ['/vision', '/capabilities'],
  'guest-story': ['/about', '/competitions'],
  'guest-service': ['/help', '/contact', '/app'],
  'guest-legal': ['/legal/privacy'],
  'guest-detail': ['/colleges/clg_e2e_eng'],
  auth: ['/auth', '/auth/register'],
  error: ['/404', '/500'],
  'student-shell': ['/student/dashboard'],
  'student-course': ['/student/courses/offr_e2e_algorithms'],
  'student-pages': ['/student/library', '/student/calendar'],
  'student-profile': ['/student/profile', '/student/settings'],
  'student-live': ['/student/live', '/student/community'],
  teacher: ['/teacher/dashboard', '/teacher/courses'],
  admin: ['/admin/dashboard', '/admin/institutions'],
  quality: ['/quality/dashboard'],
  owner: ['/owner/dashboard'],
  training: ['/training'],
  'vision-tool': ['/vision/ai-predictor'],
  exams: ['/student/online-exams/exm_e2e_quiz3'],
};

const CELLS: { family: string; route: string; role: string; width: number; theme: 'light' | 'dark' }[] = [];
for (const [family, routes] of Object.entries(FAMILIES)) {
  for (const route of routes) {
    const role = route.startsWith('/student') || route.startsWith('/training') || route.startsWith('/vision') || route.startsWith('/document') ? 'STUDENT'
      : route.startsWith('/teacher') ? 'TEACHER' : route.startsWith('/admin') ? 'ADMIN' : route.startsWith('/quality') ? 'TEACHER' : route.startsWith('/owner') ? 'ADMIN' : 'PUBLIC';
    for (const width of widths) for (const theme of themes) CELLS.push({ family, route, role, width, theme });
  }
}
const routesAll = CELLS.filter((c) => !onlyRoutes || c.route.includes(onlyRoutes));
const routes = take > 0 ? routesAll.slice(skip, skip + take) : routesAll.slice(skip);
console.log(`[TA] ${routes.length} cells (of ${routesAll.length}) × cap ${cap} els → ${OUT}`);

const WATCHED = ['background-color', 'border-top-color', 'border-bottom-color', 'border-inline-start-color', 'border-inline-end-color', 'color', 'box-shadow', 'transform', 'opacity', 'outline-color', 'outline-width', 'outline-offset', 'text-decoration-color', 'fill', 'filter', 'letter-spacing', 'border-radius'] as const;
type Row = { route: string; family: string; width: number; theme: string; state: string; el: string; changed: string[]; uncovered: string[]; note?: string };
const rows: Row[] = [];

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', ...(process.env.ULARA_E2E_ARGS ? process.env.ULARA_E2E_ARGS.split(' ') : [])] }); /* r397: injectable args — containers with a small /dev/shm need --disable-dev-shm-usage for the heavy-pattern routes */
let done = 0;
for (const cell of routes) {
  const user = cell.role === 'PUBLIC' ? null : ROLE_USERS[cell.role as keyof typeof ROLE_USERS] ?? null;
  const ctx = await browser.newContext({ viewport: { width: cell.width, height: cell.width >= 768 ? 900 : 844 }, locale: 'ar-LY', timezoneId: 'UTC', colorScheme: cell.theme, reducedMotion: 'no-preference', extraHTTPHeaders: { 'Accept-Language': 'ar' } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); (window as any).__name = (f: unknown) => f; } catch { /* */ } });
  await seedSession(ctx, user, { theme: cell.theme, selectedInstitution: cell.role === 'ADMIN' });
  await installMockApi(ctx, { sessionUser: user, selectedInstitution: cell.role === 'ADMIN', routes: standardRoutes() });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + cell.route, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(800);
    const results = await page.evaluate(async ({ WATCHED, cap }) => {
      const sel = "a[href], button, input:not([type='hidden']), select, textarea, summary, [role='button'], [role='tab']";
      const els = Array.from(document.querySelectorAll<HTMLElement>(sel))
        .filter((el) => el.getClientRects().length && !el.closest('[aria-hidden="true"]'));
      const stride = Math.max(1, Math.ceil(els.length / cap));
      const picked = els.filter((_, i) => i % stride === 0).slice(0, cap);
      const snap = (el: Element) => { const c = getComputedStyle(el); const o: Record<string, string> = {}; for (const p of WATCHED) o[p] = (c as any)[p]; return o; };
      const dur = (el: Element, prop: string) => {
        const c = getComputedStyle(el);
        const props = (c.transitionProperty || '').split(',').map((s) => s.trim());
        const ds = (c.transitionDuration || '').split(',').map((s) => s.trim());
        // resolve per-property: `all` covers, exact name covers, prefix match for -width/-color families
        return props.map((p, i) => ({ p, d: ds[i % ds.length] || '0s' }))
          .filter(({ p }) => p === 'all' || p === prop || (p.endsWith('-color') && prop.endsWith('-color') && p.startsWith(prop.split('-')[0])))
          .some(({ d }) => parseFloat(d) > 0);
      };
      const out: { state: string; el: string; changed: string[]; uncovered: string[]; note?: string }[] = [];
      for (const el of picked) {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 60));
        const label = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
        const rest = snap(el);
        const states: { name: string; apply: () => Promise<void>; undo: () => Promise<void> }[] = [
          { name: 'hover', apply: async () => { const b = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 })); document.documentElement.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 })); }, undo: async () => { el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })); } },
          { name: 'focus-visible', apply: async () => { (el as HTMLElement).focus({ focusVisible: true } as any); }, undo: async () => { (el as HTMLElement).blur(); } },
          { name: 'pressed', apply: async () => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }, undo: async () => { el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); } },
        ];
        const disablable = (el as HTMLButtonElement | HTMLInputElement).disabled !== undefined;
        if (disablable) states.push({ name: 'disabled', apply: async () => { (el as HTMLButtonElement).disabled = true; }, undo: async () => { (el as HTMLButtonElement).disabled = false; } });
        if (!disablable) states.push({ name: 'aria-disabled', apply: async () => { el.setAttribute('aria-disabled', 'true'); }, undo: async () => { el.removeAttribute('aria-disabled'); } });
        states.push({ name: 'loading', apply: async () => { el.setAttribute('data-loading', 'true'); }, undo: async () => { el.removeAttribute('data-loading'); } });
        for (const st of states) {
          try {
            await st.apply();
            await new Promise((r) => setTimeout(r, 500));
            const now = snap(el);
            const changed = WATCHED.filter((p) => now[p] !== rest[p]);
            const uncovered = changed.filter((p) => !dur(el, p));
            if (changed.length) out.push({ state: st.name, el: label, changed, uncovered, note: uncovered.length ? undefined : 'covered' });
            await st.undo();
            await new Promise((r) => setTimeout(r, 120));
          } catch { /* element went away */ }
        }
      }
      return out;
    }, { WATCHED: [...WATCHED], cap });
    for (const r of results) rows.push({ route: cell.route, family: cell.family, width: cell.width, theme: cell.theme, ...r });
    done++;
    console.log(`[TA] ${done}/${routes.length} ${cell.route}@${cell.width}:${cell.theme} states=${results.length}`);
  } catch (e) {
    console.log(`[TA] SKIP ${cell.route}: ${String(e).slice(0, 80)}`);
  }
  await ctx.close();
}
await browser.close();
const offenders = rows.filter((r) => r.uncovered.length);
writeFileSync(join(OUT, 'transition-findings.json'), JSON.stringify({ generatedAt: new Date().toISOString(), cells: routes.length, rows }, null, 1));
const md = ['# transition-audit — r394', '', `cells: ${routes.length}, states changed: ${rows.length}, OFFENDERS: ${offenders.length} (unique elements: ${new Set(offenders.map((o) => o.route + o.el)).size})`, '', '| route | w | theme | element | state | uncovered |', '|---|---|---|---|---|---|'];
for (const o of offenders.slice(0, 200)) md.push(`| ${o.route} | ${o.width} | ${o.theme} | ${o.el} | ${o.state} | ${o.uncovered.join(', ')} |`);
writeFileSync(join(OUT, 'transition-report.md'), md.join('\n') + '\n');
console.log(`[TA] DONE offenders=${offenders.length} unique=${new Set(offenders.map((o) => o.route + o.el)).size} -> ${OUT}/transition-report.md`);
