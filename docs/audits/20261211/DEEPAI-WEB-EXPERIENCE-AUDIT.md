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

### Subagent A — visual engineering (`agent/deepai/visual-engineering-20261211`)

(Report lands here at integration; round 1 was cancelled after ~1 h with zero file changes, round 2 running with full access.)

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

(To be completed at integration time.)
