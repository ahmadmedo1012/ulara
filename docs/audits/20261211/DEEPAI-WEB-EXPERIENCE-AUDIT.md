# DEEPAI — Web Experience Audit (2026-12-11)

Lead lane: `agent/deepai-web-experience-20261211` · Subagent A: `agent/deepai/visual-engineering-20261211` · Subagent B: `agent/deepai/ux-accessibility-20261211`
Baseline: `origin/main` @ `4e0b4447` · Round label used in commits: `r415`.

## 1. Scope and method

- Full frontend source inventory: **612 files** under `frontend/src/` (285 components, 123 styles, 96 pages, 60 lib, 32 hooks, plus brand/stores/utils/data/assets).
- Route graph generated from the real registry (`frontend/src/App.tsx` + `lib/routes.ts`): **53 route entries**, **139 lazy components** → `docs/audits/20261211/route-graph.tsv`.
- Lab performance probe: `frontend/tests/quality/shared/perf-measure.mjs` (Playwright, PerformanceObserver LCP/CLS/long-task, JS transfer weight) against the production build served by `vite preview`.

## 2. Performance results (LAB — local preview, 1280×800, localhost network; production network latency not included)

| route | TTFB | load | LCP | CLS | long tasks | JS (uncompressed) | requests |
|---|---|---|---|---|---|---|---|
| `/` (landing) | 28 ms | 201 ms | **640 ms** | **0.0161** | 1 × 360 ms | 263 KB | 32 |
| `/auth` | 2 ms | 64 ms | 252 ms | 0 | 1 × 66 ms | 341 KB | 36 |
| `/nope` (404) | 2 ms | 67 ms | 240 ms | 0.0156 | — | 378 KB | 51 |

Against Google CWV good thresholds (LCP ≤ 2.5 s, INP < 200 ms, CLS < 0.1): **LCP and CLS pass in lab**. Observations:

- One **360 ms long task** on the landing route — main-thread blocking during hydration/first paint. Candidate: eager work in the landing entry graph. Severity: low (lab, fast localhost CPU still shows it).
- 404 route pulls **378 KB / 51 requests** — more than `/auth`; error pages should be the cheapest surface. Severity: low.
- Bundle gate (advisory): **873.7 KB gz total, 49.4 KB entry, pdf 93.5 KB** — measured with `scripts/check-bundle-size.mjs`; no ceiling configured.

Field/user data (RUM) is not available in this environment; lab numbers only, stated as such.

## 3. Design gate baseline (all green before changes)

- `check-colors.sh --strict`: OK — no raw color literals outside sanctioned zones.
- `check-raw-css.sh --strict`: PASS — type/radius/spacing discipline holds.
- `check-icons.sh`: OK — Lucide-only discipline holds.
- `check-bundle-size.mjs`: OK (advisory measurement).

## 4. Protected GLM paths (read-only this round; deferred findings only)

`origin/agent/glm53-public-platform-20261211` touches: `AppShell.tsx`, `GlobalSearch.tsx`, `ScrollSpine.tsx`, `Topbar.tsx`, `useScrollRestoration.ts`, `PageHeader.tsx`, `Sheet.tsx`, `SplitView.tsx`, `useOnboardingState.ts`, `lib/theme.ts`, `styles/shared/r359-grammar.css`, `tests/unit/DataSheet-rowTo.test.tsx`, `tests/unit/useScrollRestoration.test.tsx`, `package-lock.json`.
Unmerged `polish/r414` touches: `styles/landing/r369-pages.css`, `styles/public/public-editorial.css`.
No second GLM worktree or branch was found locally or on the remote at inspection time (branches, `git worktree list --porcelain`, dirty status of every worktree checked).

## 5. Subagent deliverables

(Subagent sections appended below as their reports land.)

## 6. Lead findings and changes

(To be completed at integration time with commit hashes.)

## 7. Remaining defects and deferred fixes

(To be completed at integration time.)
