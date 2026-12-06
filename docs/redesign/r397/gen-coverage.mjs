#!/usr/bin/env node
/**
 * gen-coverage.mjs — mechanically generate `docs/redesign/r397/COVERAGE.md`
 * from the ACTUAL route table (`frontend/src/App.tsx`), never a hand list.
 *
 * Usage:
 *   node docs/redesign/r397/gen-coverage.mjs [--sweep=<sweep-report.json|.json.gz>]
 *                                            [--out=<path>] [--title-suffix=…]
 *
 * Rows = every `<Route path=…>` element in App.tsx. Measured at r397
 * round 2: 158 path-bearing route elements (multi-line tags included).
 * The "183" figure in earlier prose was a `grep -o '<Route'` artifact:
 * 177 exact `<Route` tags (158 with path + 19 layout `<Route element=…>`
 * wrappers) + 6 `<Route*`-named components (`<Routes>`, `<RouteMark>`,
 * `<RouteProgress>`, `<RouteErrorBoundary>`, `<RouteCanonical>`,
 * `<RoutedCursorManager`). Code wins over docs.
 *
 * Sweep columns fill from a sweep report's per-cell `results[]`
 * (`route × width × theme`), P0/P1 aggregated per route. Without
 * `--sweep`, every status reads honestly as not-yet-measured.
 *
 * Evidence lives outside git (`~/ulara-evidence/r397/`); this file
 * only records numbers and paths.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const APP = join(ROOT, 'frontend', 'src', 'App.tsx');
const ROUTES = join(ROOT, 'frontend', 'src', 'lib', 'routes.ts');

/* ── 1. the ROUTES constant map ─────────────────────────────────── */
const routesSrc = readFileSync(ROUTES, 'utf8');
const CONST = {};
for (const m of routesSrc.matchAll(/^\s{2}(\w+):\s*'([^']*)'/gm)) CONST[m[1]] = m[2];

/* ── 2. every <Route path=…> in App.tsx, in document order ──────── */
const app = readFileSync(APP, 'utf8');
const found = [];
for (const m of app.matchAll(/<Route\s+[^>]*?\bpath=(?:"([^"]+)"|\{ROUTES\.(\w+)\}|\{\s*`([^`]+)`\s*\})/g)) {
  const literal = m[1] ?? (m[2] ? CONST[m[2]] : m[3]);
  const window = app.slice(m.index, m.index + 400);
  found.push({
    path: literal ?? `UNRESOLVED:${m[2] ?? m[3]}`,
    key: m[2] ?? null,
    redirect: /<Navigate\b/.test(window),
    param: /:\w+/.test(literal ?? ''),
  });
}

/* ── 3. role + class classification (prefix map, documented) ────── */
const ROLE_BY_PREFIX = [
  ['/student', 'STUDENT', 'طالب'],
  ['/teacher', 'TEACHER', 'أستاذ'],
  ['/admin', 'ADMIN', 'إدارة'],
  ['/quality', 'QUALITY', 'جودة'],
  ['/owner', 'OWNER', 'مالك'],
  ['/institution', 'INSTITUTIONAL', 'مؤسسسي'],
  ['/auth', 'guest', 'عام'],
  ['/legal', 'guest', 'قانوني'],
  ['/colleges', 'guest', 'عام'],
  ['/capabilities', 'guest', 'عام'],
  ['/training', 'shared', 'مشترك'],
  ['/community', 'shared', 'مشترك'],
  ['/achievements', 'shared', 'مشترك'],
  ['/settings', 'shared', 'مشترك'],
  ['/notifications', 'shared', 'مشترك'],
  ['/__', 'design', 'نظام تصميم'],
];
function classify(p) {
  if (p === '/') return ['guest', 'عام'];
  for (const [prefix, role, cls] of ROLE_BY_PREFIX) if (p.startsWith(prefix)) return [role, cls];
  return ['shared', 'مشترك'];
}

/* ── 4. optional sweep merge ────────────────────────────────────── */
const sweepArg = process.argv.find((a) => a.startsWith('--sweep='))?.split('=')[1];
const perRoute = new Map();
let sweepTotals = null;
if (sweepArg && existsSync(sweepArg)) {
  const raw = readFileSync(sweepArg);
  const report = JSON.parse(sweepArg.endsWith('.gz') ? gunzipSync(raw).toString('utf8') : raw.toString('utf8'));
  sweepTotals = report.totals ?? null;
  for (const cell of report.results ?? []) {
    const agg = perRoute.get(cell.route) ?? { p0: 0, p1: 0, cells: 0, w1440: {}, w390: {} };
    agg.cells += 1;
    for (const f of cell.findings ?? []) {
      const sev = String(f.sev ?? f.severity ?? f.level ?? f.cls ?? '').toUpperCase();
      if (sev === 'P0') agg.p0 += 1;
      else if (sev === 'P1') agg.p1 += 1;
    }
    const wkey = cell.width === 1440 ? 'w1440' : cell.width === 390 ? 'w390' : null;
    if (wkey) agg[wkey][cell.theme] = true;
    perRoute.set(cell.route, agg);
  }
}

/* ── 5. emit COVERAGE.md ────────────────────────────────────────── */
const out = process.argv.find((a) => a.startsWith('--out='))?.split('=')[1]
  ?? join(ROOT, 'docs', 'redesign', 'r397', 'COVERAGE.md');
const mark = (agg, wkey, theme) => (agg && agg[wkey][theme] ? '✔' : '—');
const rows = found.map((r, i) => {
  const [role, cls] = classify(r.path);
  const agg = perRoute.get(r.path);
  const status = agg
    ? `مُغطى (sweep ${agg.cells} خلية · P0 ${agg.p0} · P1 ${agg.p1})`
    : r.redirect
      ? 'إعادة توجيه — بلا سطح (مستثنى بتوثيق)'
      : 'لم يُقَس بعد';
  return `| ${i + 1} | \`${r.path}\` | ${role} | ${cls} | ${mark(agg, 'w1440', 'light')}/${mark(agg, 'w1440', 'dark')} | ${mark(agg, 'w390', 'light')}/${mark(agg, 'w390', 'dark')} | ${agg ? `${agg.p0}/${agg.p1}` : '—'} | ${status} |`;
});

const header = `# ULARA r397 — Route Coverage (\`COVERAGE.md\`)

> **Generated — do not hand-edit.** \`node docs/redesign/r397/gen-coverage.mjs [--sweep=…]\`
> Rows = every \`<Route path=…>\` in \`frontend/src/App.tsx\`, extracted mechanically.
> **Measured route census (this generator):** ${found.length} path-bearing route elements
> (${found.filter((r) => r.key).length} \`ROUTES\` constants + ${found.filter((r) => !r.key).length} literal paths; multi-line tags included).
> The historical "183" was a \`grep -o '<Route'\` artifact: 158 routed + 19 layout
> \`<Route element=…>\` wrappers + 6 \`<Route*\`-named components (\`<Routes>\`,
> \`<RouteMark>\`, \`<RouteProgress>\`, \`<RouteErrorBoundary>\`, \`<RouteCanonical>\`,
> \`<RoutedCursorManager>\`) — code wins over docs.
> Redirect rows have no surface and are excluded by documentation; param routes
> are swept at their concrete fixture ids. Evidence outside git:
> \`/home/rh2011/ulara-evidence/r397/\`. Sweep totals${sweepTotals ? `: P0 ${sweepTotals.P0} · P1 ${sweepTotals.P1} · P2 ${sweepTotals.P2}` : ': not measured yet'}.

| # | المسار | الدور | الفئة | 1440 فاتح/داكن | 390 فاتح/داكن | P0/P1 | الحالة |
|---|---|---|---|---|---|---|---|
`;
writeFileSync(out, header + rows.join('\n') + '\n');
console.log(`gen-coverage: ${found.length} routes → ${out}${sweepTotals ? ` (sweep P0 ${sweepTotals.P0} · P1 ${sweepTotals.P1})` : ' (no sweep — all rows unmeasured)'}`);
