#!/usr/bin/env node
/**
 * r376 — the whole-product sweep.
 *
 * ONE cell = (route × role × viewport × theme). For every cell it records
 * the seven defects a screenshot review keeps missing, the numeral
 * census, and the accessibility violations that matter, then writes one
 * JSON report. It does NOT replace its predecessors — it composes them:
 *
 *   docs/redesign/r369/audit.mjs        overlap / overflow / 44px (public)
 *   docs/redesign/r369/audit-authed.mjs the same, inside the app shell
 *   docs/redesign/r374/census-numbers.mjs  crash strings, mixed numerals
 *   frontend/tests/audit/routes.ts      the route universe (not guessed)
 *   frontend/tests/e2e/fixtures/*       the hermetic transport (no backend)
 *
 * Why a new file and not a new audit.mjs: those scripts take ONE url and
 * seven widths. This one takes every route × every role and answers the
 * round's acceptance question — "is any role still showing a P0/P1?" —
 * with a number.
 *
 * Usage (see docs/redesign/r376/README-sweep.md):
 *   node docs/redesign/r376/sweep.mjs --list                 routes only
 *   node docs/redesign/r376/sweep.mjs --matrix=smoke        6 routes × 2
 *   node docs/redesign/r376/sweep.mjs --matrix=public       public, all widths
 *   node docs/redesign/r376/sweep.mjs --matrix=full         everything
 *   node docs/redesign/r376/sweep.mjs --route=/help --role=guest
 *
 * Needs a running app (vite dev on 5310, or `vite preview` on 4173):
 *   SWEEP_BASE_URL=http://127.0.0.1:5310 node docs/redesign/r376/sweep.mjs
 *
 * Exit code 1 when a P0 is found, 0 otherwise (P1s are reported, not
 * fatal, so the runner can triple as the commit-time smoke gate).
 *
 * D05 (r379): the probe measures the REAL scroller (.content in role
 * shells, the document on guest pages) and reports density per screen
 * (elements per screen, text blocks per viewport, tightest gap). Crowded
 * cells ride a P2 `crowded` finding; the report carries `densityByRole`
 * with the most-crowded and emptiest routes per role.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium, firefox, webkit } from 'playwright';

import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport.ts';
import { LECTURE_ID, OFFERING_ID, ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures.ts';
import { rankByCrowding } from '../../../frontend/src/lib/density.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const appBase = (process.env.SWEEP_BASE_URL ?? 'http://127.0.0.1:5310').replace(/\/$/, '');

/* ── arguments ─────────────────────────────────────────────────── */

const argv = process.argv.slice(2);
const flag = (name: string, fallback?: string) => {
  const hit = argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  const eq = hit.indexOf('=');
  return eq === -1 ? '1' : hit.slice(eq + 1);
};
const matrix = flag('matrix', 'full')!;
const onlyRoute = flag('route');
/** `--route=/a,/b` sweeps a comma-separated subset (a class fix touches a
 * handful of routes; re-running the whole matrix for them wastes minutes). */
const onlyRoutes = onlyRoute ? onlyRoute.split(',').map((r) => r.trim()).filter(Boolean) : null;
const onlyRole = flag('role');
const outPath = resolve(repoRoot, flag('out', 'docs/redesign/r376/sweep-report.json')!);
const listOnly = argv.includes('--list');
const workers = Math.max(1, Number(flag('workers', String(Math.min(6, Math.max(2, availableParallelism() - 1))))));
const quiet = argv.includes('--quiet');
/* r376 R6 — the same smoke matrix on the other two engines. Chromium is
 * the default; webkit is the iPhone truth, firefox the third. */
const engine = (flag('browser', 'chromium') ?? 'chromium') as 'chromium' | 'webkit' | 'firefox';

/* ── the route universe: derived, never guessed ─────────────────── */

const rolesSrc = readFileSync(resolve(repoRoot, 'frontend/src/lib/routes.ts'), 'utf8');
const ROUTE_CONST: Record<string, string> = {};
for (const m of rolesSrc.matchAll(/^\s{2}(\w+):\s*'([^']+)',/gm)) {
  if (m[1] && m[2]) ROUTE_CONST[m[1]] = m[2];
}

type Role = 'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY' | 'OWNER';
type CellRole = Role | 'guest';

/** Shared surfaces served to any signed-in role (App.tsx bare
 * <ProtectedRoute/>); swept as STUDENT, matching tests/audit/routes.ts. */
const SHARED_AUTHED = new Set(['/achievements', '/community', '/training', '/document', '/settings']);

function roleFor(path: string): CellRole {
  if (path.startsWith('/student')) return 'STUDENT';
  if (path.startsWith('/teacher')) return 'TEACHER';
  if (path.startsWith('/admin')) return 'ADMIN';
  if (path.startsWith('/institution')) return 'ADMIN';
  if (path.startsWith('/quality')) return 'QUALITY';
  if (path.startsWith('/owner')) return 'OWNER';
  if (SHARED_AUTHED.has(path) || path.startsWith('/training/')) return 'STUDENT';
  return 'guest';
}

const appSrc = readFileSync(resolve(repoRoot, 'frontend/src/App.tsx'), 'utf8').split('\n');
const routes: { path: string; role: CellRole }[] = [];
const seen = new Set<string>();
for (let i = 0; i < appSrc.length; i += 1) {
  const line = appSrc[i] ?? '';
  const m = line.match(/path=(?:"([^"]+)"|\{ROUTES\.(\w+)\})/);
  if (!m) continue;
  const path = m[1] ?? ROUTE_CONST[m[2] ?? ''];
  if (!path) continue;
  /* the router's catch-all (`*`) is not a route you can visit */
  if (path.includes('*')) continue;
  /* a redirect is not a surface — <Navigate> appears on the same or the
     next two lines of the same <Route>. */
  const window = appSrc.slice(i, i + 3).join(' ');
  if (/<Navigate/.test(window)) continue;
  if (seen.has(path)) continue;
  seen.add(path);
  routes.push({ path, role: roleFor(path) });
}

/* :param placeholders resolve to the mock transport's own fixture ids,
 * exactly like tests/audit/surface-inventory.spec.ts (r293). */
const PARAMS: Record<string, string> = {
  offeringId: OFFERING_ID,
  lectureId: LECTURE_ID,
  lessonId: '1',
  id: '1',
  templateId: '1',
  meetingId: '1',
  slug: 'intro',
  filename: 'sample.pdf',
};
/* D08 (r379): the institution detail routes share ONE param name
 * (:id) for five different entities — secrets the name-keyed PARAMS
 * map cannot distinguish (people/:id needs person_1, programs/:id
 * needs prog_1, …). The mock transport serves ONLY these fixture
 * IDs and answers a loud 501 for anything else (by design), so a
 * generic '1' landed every detail cell on its error state. Resolve
 * by the preceding path segment — the r293 MOCK_PARAM_DEFAULTS
 * precedent, narrowed to institution detail seats. */
const INSTITUTION_DETAIL_IDS: Record<string, string> = {
  people: 'person_1',
  appointments: 'appt_1',
  councils: 'council_1',
  programs: 'prog_1',
  facilities: 'fac_1',
  research: 'res_proj_1',
};
const resolvePath = (path: string): string => {
  const segs = path.split('/');
  return segs
    .map((seg, i) => {
      if (!seg.startsWith(':')) return seg;
      if (path.startsWith('/institution/')) {
        const prev = segs[i - 1] ?? '';
        if (prev === 'meetings') return 'meeting_1';
        const mapped = INSTITUTION_DETAIL_IDS[prev];
        if (mapped) return mapped;
      }
      return PARAMS[seg.slice(1)] ?? '1';
    })
    .join('/');
};

/* ── the matrix ────────────────────────────────────────────────── */

const PUBLIC_WIDTHS = [320, 360, 390, 768, 1024, 1440, 1920];
const AUTHED_WIDTHS = [320, 390, 768, 1440];
const SMOKE_ROUTES = [
  '/',
  '/capabilities',
  '/help',
  '/student/dashboard',
  '/student/courses',
  '/teacher/assignments',
  '/admin/dashboard',
];

let cells: { route: string; raw: string; role: CellRole; width: number; dark: boolean }[] = [];
for (const { path, role } of routes) {
  if (onlyRoutes && !onlyRoutes.includes(path) && !onlyRoutes.includes(resolvePath(path))) continue;
  if (onlyRole && role !== onlyRole) continue;
  if (matrix === 'smoke' && !SMOKE_ROUTES.includes(path)) continue;
  if (matrix === 'public' && role !== 'guest') continue;
  const widths = matrix === 'smoke' ? [390, 1440] : role === 'guest' ? PUBLIC_WIDTHS : AUTHED_WIDTHS;
  const themes = matrix === 'smoke' ? [false] : [false, true];
  for (const width of widths) {
    for (const dark of themes) cells.push({ route: resolvePath(path), raw: path, role, width, dark });
  }
}
if (onlyRoutes) cells = cells.filter((c) => onlyRoutes.includes(c.route) || onlyRoutes.includes(c.raw));

if (listOnly) {
  const byRole = new Map<string, number>();
  for (const { path, role } of routes) byRole.set(role, (byRole.get(role) ?? 0) + 1);
  console.log(`routes: ${routes.length}  cells(${matrix}): ${cells.length}  workers: ${workers}`);
  for (const [role, n] of [...byRole].sort()) console.log(`  ${role.padEnd(8)} ${n}`);
  console.log(routes.map((r) => `${r.role.padEnd(8)} ${r.path}`).join('\n'));
  process.exit(0);
}

/* ── per-cell probes ───────────────────────────────────────────── */

const AXE_SRC = readFileSync(resolve(repoRoot, 'node_modules/axe-core/axe.min.js'), 'utf8');

const CLS_INIT = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  w.__r376cls = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!entry.hadRecentInput) w.__r376cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {
    /* layout-shift unsupported — CLS stays 0, reported as such */
  }
  try {
    sessionStorage.setItem('ulara-intro-skip', '1');
  } catch {
    /* storage blocked */
  }
};

type Finding = { level: 'P0' | 'P1' | 'P2'; klass: string; detail: string };

const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/;
const LATIN_DIGIT = /[0-9]/;
const CRASH = /\b(NaN|Infinity|undefined|\[object Object\])\b/;

/** The in-page probe and init script are PLAIN JS files read as text:
 * tsx/esbuild rewrites every function it compiles (keepNames adds a
 * `__name` helper), and a serialized function would call that helper
 * inside the browser, where it does not exist. A string survives intact. */
const PROBE_SRC = readFileSync(resolve(here, 'probe-page.js'), 'utf8');
const INIT_SRC = readFileSync(resolve(here, 'init-page.js'), 'utf8');

type ProbeResult = {
  overflow: number;
  scrollHeight: number;
  docScrollHeight: number;
  container: string;
  containerScrollHeight: number;
  containerClientHeight: number;
  screens: number;
  elementCountTotal: number;
  textBlockCountTotal: number;
  elementsPerScreen: number;
  textBlocksPerViewport: number;
  minGapPx: number | null;
  textBlocksFirstScreen: number;
  crowded: boolean;
  crowdedReasons: string[];
  textOverText: string[];
  covered: string[];
  small24: string[];
  small44: string[];
  unnamedIcon: string[];
  crash: string[];
  mixedNumerals: string[];
  percentOdd: string[];
  headings: number;
  h1: string[];
  fontsOk: boolean;
  cls: number;
};

const scrollWalk = async (page: import('playwright').Page) => {
  /* string evaluations: a compiled arrow would carry the `__name` helper.
   * D05 (r379): walk the REAL scroller. Role shells scroll .content
   * (window.scrollTo never moves it, so lazy reveals and Intersection-
   * Observer bands below the fold never fire); guest pages scroll the
   * window. The container is picked the same way probe-page.js picks it. */
  const h = (await page.evaluate(
    '(document.querySelector(".has-shell .content") || document.querySelector(".content") || document.documentElement).scrollHeight',
  )) as number;
  for (let y = 0; y < h; y += 800) {
    await page.evaluate(
      `(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = ${y}; else window.scrollTo(0, ${y}); })()`,
    );
    await page.waitForTimeout(30);
  }
  await page.evaluate(
    "(function () { var el = document.querySelector('.has-shell .content') || document.querySelector('.content'); if (el) el.scrollTop = 0; else window.scrollTo(0, 0); })()",
  );
  await page.waitForTimeout(200);
};

/* ── the worker ────────────────────────────────────────────────── */

type Cell = { route: string; raw: string; role: CellRole; width: number; dark: boolean };
type CellResult = {
  route: string;
  role: CellRole;
  width: number;
  theme: 'light' | 'dark';
  finalUrl: string;
  bounced: boolean;
  findings: Finding[];
  metrics: Record<string, number | string | boolean | string[] | null>;
};

async function runShard(shard: Cell[], label: number): Promise<CellResult[]> {
  const launcher = engine === 'webkit' ? webkit : engine === 'firefox' ? firefox : chromium;
  const browser =
    engine === 'chromium'
      ? await chromium.launch(process.env.PW_CHROME_CHANNEL === 'bundled' ? {} : { channel: 'chrome' })
      : await launcher.launch();
  const contexts = new Map<string, import('playwright').BrowserContext>();
  const results: CellResult[] = [];

  const ctxFor = async (role: CellRole, dark: boolean) => {
    const key = `${role}:${dark}`;
    const hit = contexts.get(key);
    if (hit) return hit;
    const width = 1440;
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: 'ar-LY',
      colorScheme: dark ? 'dark' : 'light',
    });
    const user = role === 'guest' ? null : ROLE_USERS[role];
    /* D08 (r379): the institution workspace renders its no-context sheet
     * (h1 only) unless the session carries an institution membership —
     * the fixture had neither, so every /institution/* cell measured the
     * context-required state instead of the real pages (h1 + h2
     * sections). ADMIN sweeps those routes (roleFor) and a real ADMIN
     * session always has a membership, so the ADMIN context selects one.
     * The mock serves /auth/me with the same context (mock-transport's
     * selectedInstitution flag owns both sides). */
    const selectedInstitution = role === 'ADMIN';
    await installMockApi(ctx, { sessionUser: user as never, selectedInstitution });
    await seedSession(ctx, user as never, { theme: dark ? 'dark' : 'light', selectedInstitution });
    await ctx.addInitScript({ content: INIT_SRC });
    contexts.set(key, ctx);
    return ctx;
  };

  for (const cell of shard) {
    const ctx = await ctxFor(cell.role, cell.dark);
    const page = await ctx.newPage();
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failed: string[] = [];
    const apiGaps: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text().slice(0, 160);
      consoleErrors.push(text);
    });
    page.on('pageerror', (e) => pageErrors.push(e.message.slice(0, 160)));
    page.on('requestfailed', (req) => {
      if (req.url().includes('/api/')) return;
      failed.push(`${req.method()} ${req.url().slice(-60)} ${req.failure()?.errorText ?? ''}`.slice(0, 120));
    });
    page.on('response', (res) => {
      const url = res.url();
      if (url.includes('/api/') && res.status() >= 500) apiGaps.push(`${res.status()} ${url.replace(appBase, '').slice(0, 70)}`);
      else if (!url.includes('/api/') && res.status() >= 400) failed.push(`${res.status()} ${url.replace(appBase, '').slice(0, 70)}`);
    });

    await page.setViewportSize({ width: cell.width, height: cell.width < 900 ? 844 : 900 });

    const findings: Finding[] = [];
    let probe: ProbeResult | null = null;
    let finalUrl = `${appBase}${cell.route}`;
    let bounced = false;

    try {
      await page.goto(`${appBase}${cell.route}`, { waitUntil: 'networkidle', timeout: 30_000 });
      await page.waitForTimeout(250);
      finalUrl = page.url();
      bounced = new URL(finalUrl).pathname !== cell.route;
      await scrollWalk(page);
      probe = (await page.evaluate(`(${PROBE_SRC})(${cell.width})`)) as ProbeResult;

      /* axe: the WCAG AA set only — AAA contrast noise is not this round */
      await page.addScriptTag({ content: AXE_SRC });
      const axe = (await page.evaluate(`(async () => {
        const res = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          resultTypes: ['violations'],
        });
        return res.violations.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length }));
      })()`)) as { id: string; impact: string; count: number }[];
      for (const v of axe) {
        const level = v.impact === 'critical' ? 'P0' : v.impact === 'serious' ? 'P1' : 'P2';
        findings.push({ level, klass: 'axe', detail: `${v.id} (${v.count})` });
      }
    } catch (err) {
      findings.push({ level: 'P0', klass: 'load', detail: String(err).slice(0, 140) });
    }

    if (bounced) {
      findings.push({ level: 'P2', klass: 'bounced', detail: `→ ${new URL(finalUrl).pathname}` });
    }

    if (probe && !bounced) {
      if (probe.overflow > 0) findings.push({ level: 'P0', klass: 'overflow', detail: `+${probe.overflow}px` });
      for (const t of probe.textOverText) findings.push({ level: 'P0', klass: 'text-over-text', detail: t });
      for (const c of [...new Set(probe.covered)].slice(0, 4)) findings.push({ level: 'P0', klass: 'covered', detail: c });
      for (const s of [...new Set(probe.small24)].slice(0, 5)) findings.push({ level: 'P1', klass: 'target-24', detail: s });
      for (const s of [...new Set(probe.small44)].slice(0, 3)) findings.push({ level: 'P2', klass: 'target-44', detail: s });
      for (const s of [...new Set(probe.unnamedIcon)].slice(0, 3)) findings.push({ level: 'P1', klass: 'unnamed-control', detail: s });
      for (const s of probe.crash.slice(0, 3)) findings.push({ level: 'P0', klass: 'crash-string', detail: s });
      for (const s of probe.mixedNumerals.slice(0, 3)) findings.push({ level: 'P2', klass: 'mixed-numerals', detail: s });
      for (const s of probe.percentOdd.slice(0, 3)) findings.push({ level: 'P2', klass: 'percent', detail: s });
      if (probe.cls > 0.1) findings.push({ level: 'P1', klass: 'cls', detail: String(probe.cls) });
      if (!probe.fontsOk) findings.push({ level: 'P2', klass: 'fonts', detail: 'document.fonts.status !== loaded' });
      if (probe.headings === 0) findings.push({ level: 'P1', klass: 'no-headings', detail: 'no h1–h6 on the page' });
      if (probe.h1.length > 1) findings.push({ level: 'P2', klass: 'multi-h1', detail: probe.h1.join(' | ') });
      /* D05 density lens — P2 inventory, never gates (exit stays P0-only). */
      if (probe.crowded) {
        findings.push({ level: 'P2', klass: 'crowded', detail: probe.crowdedReasons.join('; ') || 'crowded' });
      }
    }

    for (const e of [...new Set(pageErrors)].slice(0, 3)) findings.push({ level: 'P0', klass: 'page-error', detail: e });
    for (const e of [...new Set(failed)].slice(0, 3)) findings.push({ level: 'P1', klass: 'failed-request', detail: e });
    for (const e of [...new Set(apiGaps)].slice(0, 2)) findings.push({ level: 'P2', klass: 'api-gap', detail: e });
    /* a React/console error is real, but the dev overlay and vite HMR
     * chatter are not part of the shipped surface. */
    for (const e of [...new Set(consoleErrors)].filter((t) => !/vite|React DevTools|Download the React/i.test(t)).slice(0, 3)) {
      findings.push({ level: 'P1', klass: 'console-error', detail: e });
    }

    results.push({
      route: cell.route,
      role: cell.role,
      width: cell.width,
      theme: cell.dark ? 'dark' : 'light',
      finalUrl,
      bounced,
      findings,
      metrics: probe
        ? {
            scrollHeight: probe.scrollHeight,
            container: probe.container,
            docScrollHeight: probe.docScrollHeight,
            containerScrollHeight: probe.containerScrollHeight,
            containerClientHeight: probe.containerClientHeight,
            screens: probe.screens,
            elementCountTotal: probe.elementCountTotal,
            textBlockCountTotal: probe.textBlockCountTotal,
            elementsPerScreen: probe.elementsPerScreen,
            textBlocksPerViewport: probe.textBlocksPerViewport,
            minGapPx: probe.minGapPx,
            textBlocksFirstScreen: probe.textBlocksFirstScreen,
            crowded: probe.crowded,
            crowdedReasons: probe.crowdedReasons,
            headings: probe.headings,
            h1: probe.h1[0] ?? '',
            cls: probe.cls,
            fontsOk: probe.fontsOk,
          }
        : {},
    });
    await page.close();
    if (!quiet) {
      const p0 = findings.filter((f) => f.level === 'P0').length;
      const p1 = findings.filter((f) => f.level === 'P1').length;
      console.log(`[w${label}] ${cell.role}/${cell.route} @${cell.width}${cell.dark ? ' dark' : ''} → ${p0}P0 ${p1}P1`);
    }
  }

  await browser.close();
  return results;
}

/* ── run ───────────────────────────────────────────────────────── */

const started = Date.now();
const shards: Cell[][] = Array.from({ length: workers }, () => []);
cells.forEach((cell, i) => shards[i % workers]!.push(cell));
console.log(`r376 sweep — ${cells.length} cells · ${workers} workers · ${appBase} · ${matrix}`);

const all = (await Promise.all(shards.map((shard, i) => runShard(shard, i)))).flat();

/* D05 — the per-route crowding report: most crowded + emptiest routes per
 * role (WP5's worklist needs the two ends with exact numbers). Rows are
 * (route × width × theme) cells, ranked by text blocks per viewport. */
const densityRows = all
  .filter((c) => typeof c.metrics.textBlocksPerViewport === 'number')
  .map((c) => ({
    route: c.route,
    role: c.role,
    width: c.width,
    theme: c.theme,
    container: String(c.metrics.container ?? 'document'),
    screens: Number(c.metrics.screens ?? 1),
    elementsPerScreen: Number(c.metrics.elementsPerScreen ?? 0),
    textBlocksPerViewport: Number(c.metrics.textBlocksPerViewport ?? 0),
    minGapPx: c.metrics.minGapPx === null || c.metrics.minGapPx === undefined ? null : Number(c.metrics.minGapPx),
    textBlocksFirstScreen: Number(c.metrics.textBlocksFirstScreen ?? 0),
    crowded: c.metrics.crowded === true,
    crowdedReasons: Array.isArray(c.metrics.crowdedReasons)
      ? (c.metrics.crowdedReasons as unknown as string[])
      : [],
  }));
const densityByRole: Record<string, ReturnType<typeof rankByCrowding<(typeof densityRows)[number]>>> = {};
for (const role of new Set(densityRows.map((r) => r.role))) {
  densityByRole[role] = rankByCrowding(densityRows.filter((r) => r.role === role));
}

const totals = { P0: 0, P1: 0, P2: 0 };
const byRole: Record<string, { P0: number; P1: number; P2: number; cells: number }> = {};
const byClass: Record<string, { P0: number; P1: number; P2: number }> = {};
for (const cell of all) {
  const bucket = (byRole[cell.role] ??= { P0: 0, P1: 0, P2: 0, cells: 0 });
  bucket.cells += 1;
  for (const f of cell.findings) {
    totals[f.level] += 1;
    bucket[f.level] += 1;
    const k = (byClass[f.klass] ??= { P0: 0, P1: 0, P2: 0 });
    k[f.level] += 1;
  }
}

const report = {
  round: 'r376',
  generatedAt: new Date().toISOString(),
  base: appBase,
  matrix,
  durationMs: Date.now() - started,
  cells: all.length,
  totals,
  byRole,
  byClass,
  densityByRole,
  results: all,
};
writeFileSync(outPath, JSON.stringify(report, null, 1));

console.log(`\n── r376 sweep ── ${all.length} cells in ${Math.round((Date.now() - started) / 1000)}s`);
console.log(`P0 ${totals.P0} · P1 ${totals.P1} · P2 ${totals.P2}`);
for (const [role, v] of Object.entries(byRole).sort()) {
  console.log(`  ${role.padEnd(8)} cells ${String(v.cells).padStart(4)}  P0 ${v.P0}  P1 ${v.P1}  P2 ${v.P2}`);
}
console.log('  by class:');
for (const [k, v] of Object.entries(byClass).sort((a, b) => b[1].P0 + b[1].P1 - (a[1].P0 + a[1].P1))) {
  console.log(`    ${k.padEnd(16)} P0 ${v.P0}  P1 ${v.P1}  P2 ${v.P2}`);
}
console.log(`report → ${outPath}`);
console.log('  density (densest / emptiest per role):');
for (const [role, bands] of Object.entries(densityByRole).sort()) {
  const c = bands.crowded[0];
  const e = bands.empty[0];
  if (!c || !e) continue;
  /* The ranking ends (densest / emptiest by text per viewport) — an end
   * is not a crowded flag; the flag rides each row's `crowded` field. */
  console.log(
    `    ${role.padEnd(10)} densest ${c.route} @${c.width}/${c.theme}: ${c.textBlocksPerViewport} text, ${c.elementsPerScreen} elements (${c.screens} screens, gap ${c.minGapPx ?? '–'}, crowded=${c.crowded})`,
  );
  console.log(
    `    ${role.padEnd(10)} emptiest ${e.route} @${e.width}/${e.theme}: ${e.textBlocksPerViewport} text, ${e.elementsPerScreen} elements (${e.screens} screens, crowded=${e.crowded})`,
  );
}

/* the worst offenders, so a failing run is actionable without opening JSON */
const worst = all
  .filter((c) => c.findings.some((f) => f.level === 'P0'))
  .slice(0, 12)
  .map((c) => `  ${c.role}/${c.route} @${c.width}: ${c.findings.filter((f) => f.level === 'P0').map((f) => `${f.klass}=${f.detail}`).join('; ')}`);
if (worst.length) console.log(`\nP0 cells (first 12):\n${worst.join('\n')}`);

if (existsSync(outPath)) process.exitCode = totals.P0 > 0 ? 1 : 0;
