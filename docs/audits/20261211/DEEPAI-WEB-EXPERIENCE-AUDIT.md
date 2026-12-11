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

## 5. Lead findings (measured, 2026-12-11)

| # | finding | evidence | severity | action |
|---|---|---|---|---|
| L1 | Landing route shows one **360 ms long task**; CPU profiler attributes ~386 ms to native `(program)` (script parse/compile) — React render itself is tiny (`onContentResize` 37 ms is the largest app frame) | CDP Profiler trace, `vite preview`, 2026-12-11 | low | no cheap fix; entry graph already lazy (r360 F1). Recorded as the next optimization lead |
| L2 | 404 route pulls **378 KB / 51 requests** — more than `/auth`. Chunk graph: NotFoundPage → PublicShell (r369) → app-common → Modal/overlays/useResources → schemas/api → pdfUpload/useChangePassword/commonPasswords. The 404 page does not need password-strength lists or PDF-upload validation | request log, `vite preview` | low | structural (shared-chunk grouping via `lib/institutional/api.ts` barrel); deferred — refactor risk outweighs the ~60 KB win, and `public-editorial.css` is polish/r414-protected |
| L3 | The **authenticated app shell ships header/nav/main but no footer landmark** (public shells do). Verified intentional; regression suites now pin exactly this shape | authenticated-surface-baselines.quality.ts (measured) | info | pinned in tests |
| L4 | **Lighthouse (desktop, local lab): Performance 100 · Accessibility 100 · Best Practices 100 · SEO 100** on the landing; TBT 60 ms, LCP 0.2 s, CLS 0.015 | lh-landing-desktop.json (committed evidence) | info | baseline pinned |
| L5 | **No horizontal overflow at 320/375 px across all 22 public routes**; skip link + full landmarks + zero unnamed focusables on /, /auth, /404 | overflow sweep + keyboard probe, 2026-12-11 | info | pinned in tests |
| L6 | Under 6-way parallel first-hit load, a page measure can race the client-side mount (harness artifact, not product behavior — the DOM renders complete) | flaky-run screenshots vs. rendering screenshots | info | suites wait on the shell before measuring |
| L7 | Design gates (colors/raw-css/icons) and bundle measurement all green at baseline; 3336/3336 vitest tests green | gate outputs, 2026-12-11 | info | — |

| L8 | **Zero dead internal links**: all 72 static internal targets (`to=`, `navigate()`, `href=` literals) resolve against the 159 route definitions (App.tsx literals + expanded `ROUTES.*` registry); the same sweep confirms routes ride the typed registry (`path={ROUTES.x}`), making drift unlikely by construction | /tmp sweep script, re-runnable | info | sweep noted for promotion into the shared suite |

## 6. Subagent deliverables

### Subagent A — visual engineering (`agent/deepai/visual-engineering-20261211`) — INTEGRATED

Round 1 cancelled after ~1 h with zero file changes; round 2 (full access) shipped the visual audit + fixes; a short round 3 committed the in-flight M4 work after the original A run ran out of turns mid-milestone (handoff verified; final commit `866850c2` pushed).

| commit | content |
|---|---|
| `4b9d9ce4` | 16-screenshot capture wave (4 routes × 375/1440 × light/dark) |
| `e341a588` | measured audit F1–F8 (getComputedStyle / getBoundingClientRect values) |
| `e35d7ccc` | **F1 (MED)** /404 `h1` rode line-height 1.12 < the Arabic 1.35 floor → `var(--lh-normal)`; **F2 (MED)** shell topbar title had a raw `line-height: 1.2` (under-floor AND outside the token sheets) → `var(--lh-normal)`; pinned by `lh-floor-css.test.ts` (5 specs) |
| `866850c2` | visual belt: 16 capture tests + 24 zero-overflow tests (320/375/1920 × 2 themes) — **40/40 green**; post-fix evidence refresh |

Key verified-good findings (measured, not assumed): F3 journey-section «dead space» is a scroll-pinned capture artifact, not a layout defect; F4 sticky CTA is centered (12.9/14.1 px); F5 focus rings grow intentionally (r392 transition) and land at the token ring; F7 zero document-level horizontal overflow everywhere.

Lead verification (independent): vitest `tests/quality/visual` 5/5 in A's tree; after merge the combined belt runs **63/63** (`--project=quality`). Merged at `ac53992a` (config dedupe followed).

### Subagent B — UX + accessibility (`agent/deepai/ux-accessibility-20261211`) — INTEGRATED

Round 1 cancelled after ~1 h with zero file changes; round 2 (full access) shipped 4 milestones, pushed to origin. Lead review: diff inspected, no protected path touched, fixes ride the shared `useFocusTrap`/`overlayStack` contracts.

| commit | content |
|---|---|
| `e14137ae` | measured route matrix (53 literal + 106 dynamic `ROUTES.*` = 159 routes) → SUBAGENT-B-UX-A11Y.md |
| `3c9c4bf0` | measured keyboard audit: /auth tab order + `getByLabel` OK; bottom-nav targets 78×69 px (≥44); bell→panel traps focus, Esc restores; 0 unnamed focusables |
| `b5c9082e` | **F-1 (HIGH)** PrintDocHost `aria-modal` dialog had no trap/Esc/initial focus → shared `useFocusTrap` + `print-doc` overlay kind; **F-2 (MED)** AuthPage demo panel → named region + Esc + focus restore |
| `ab9d70e6` | keyboard-journeys quality belt (`tests/quality/ux/`), 6 Playwright specs |

Lead verification (independent, in the subagent's own worktree): vitest `tests/quality` **7/7**, Playwright `--project=quality` **6/6** — both reproduced green before merge. Integrated into the lead branch at `5e942cbf` (playwright.config duplicate block deduped at `b1f11ebd`; combined belt **23/23**).

## 7. Remaining defects and deferred fixes

| # | item | owner | evidence |
|---|---|---|---|
| D1 | `h1.w2-hero-title` renders at ratio 1.18 (`--w-lh-display`) — under the 1.35 Arabic floor on the biggest type in the product. Fixing = changing a WORLD-contract token rung: a design-leadership decision, not a task-scoped patch | design lead / contract owner | A's F6, measured 63.8/75.2 @375, 135.4/159.7 @1440 |
| D2 | A's F2 fix displaces the r380 pixel baselines of the 9 shell-riding pages (~1.6 px; landing/login untouched). Regenerate via the authorized `pixel-baseline.yml` CI workflow on the pinned Ubuntu renderer — never locally | integrator (CI) | A's commit note + tests/pixel/pages.pixel.ts |
| D3 | 404 route chunk graph carries app-common/api shared chunks (~60 KB avoidable in principle) | deferred — refactor risk vs. small win; `public-editorial.css` is polish/r414-protected | lead L2 |
| D4 | GLM-protected paths (AppShell, GlobalSearch, ScrollSpine, Topbar, patterns, theme lib, r359/r369 CSS) audited read-only; no defect claimed against them. The GLM branch was ACTIVE during the op (new r415 commits observed on `origin/agent/glm53-public-platform-20261211`) | GLM lanes | protected inventory §4 |

## 8. Final verification (measured on the fully merged lead tree, 2026-12-11)

- vitest full tree: **286 files / 3348 tests passed** (3336 at baseline; +12 new)
- Playwright `--project=quality`: **63/63 passed** (17 shared + 6 ux + 40 visual)
- `tsc -b --noEmit` + `tsc -p tsconfig.test.json`: clean
- production build: ✓ built (2.8 s)
- design gates on the merged tree: check-colors --strict OK, check-raw-css --strict PASS, check-icons OK, bundle 874.0 KB gz (advisory)
- lab perf on the merged build: `/` LCP 216 ms / CLS 0.0005 · `/auth` LCP 164 ms / CLS 0 · `/nope` LCP 140 ms — all within CWV good thresholds
