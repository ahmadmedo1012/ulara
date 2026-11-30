# r381 — evidence-ranked backlog

Rule: every item starts from a number measured in this repo or on CI, has one metric, one gate that
keeps it fixed, and one lane. Items with no measured gap are listed under "Checked, no gap" so nobody
re-opens them without new evidence. Ledger of landed pieces: `LEDGER.md` (run ids, SHAs).

Lanes: **web** (frontend), **be+mobile** (backend, apps/mobile), **platform** (CI, headers, deploy).
Order is by value: measured user-visible gap first, then risk, then debt.

## Ranked backlog

| # | lane | item | measured gap (source) | metric | target | gate that keeps it |
|---|---|---|---|---|---|---|
| 1 | web | Public-page performance on the CI runner | Lighthouse CI run `46458313550`: perf medians `/` 0.80, `/about` 0.85, `/help` 0.84 (dev machine 94 / 96 / 97, `r380/evidence/lighthouse-before.md`) | perf median, LCP, TBT per URL from the CI runner | +0.05 on every URL, floor raised to measured minus 0.05 | `lighthouserc.json` minScore (raise only from measured numbers) |
| 2 | web | Unused JavaScript on `/` | `unused-javascript` ~43 KB, ~150 ms (`lighthouse-before.md`, `/` run 1) | bytes of unused JS on `/` | below 25 KB | `unused-javascript` budget in lhci, size-gate numbers |
| 3 | be+mobile | Dashboard handler latency | `/me/dashboard` p99 283 ms, teacher dashboard p99 393 ms at 20 connections, 75 to 101 req/s (`r380/evidence/load-test.md`) | p99 and queries per request, same harness | p99 down 30% or more, query count recorded | committed load-test json + a test that pins the query count |
| 4 | platform | UX probes run only on schedule or dispatch | `product-sweep.yml` ux job is skipped on push (`46470757767`: ux probes skipped); keyboard, zoom 200%, reduced-motion, forced-colors never gate a push | probe coverage per push | style-touching pushes run the probes | path-filtered ux job on push |
| 5 | web | Test coverage holes by page | no coverage tooling in `frontend/package.json`; count of `src/pages` exports with no test referencing them is unmeasured | pages with zero spec or unit reference | list + each hole gets a hermetic spec | `scripts/gates` ratchet: hole count may only fall |
| 6 | platform | Dead code and duplication debt | `scripts/deadcode/baseline.json`: unusedExports 18, unusedExportedTypes 212, unusedFiles 1, unusedDevDependencies 1, jscpd 242 blocks | each count | unusedExports 18 to 0, unusedFiles 1 to 0, devDependency 1 to 0 | `scripts/deadcode/check.sh` ratchet (re-pin in the same commit) |
| 7 | platform | CSP review | `vercel.json` CSP has `style-src 'unsafe-inline'`, no `frame-ancestors`, no `form-action`; Lighthouse `inspector-issues` on `/auth` (`lighthouse-after.md`) | directives present, `inspector-issues` audit | add `frame-ancestors 'self'`, `form-action 'self'`; measure whether `style-src` inline can go | header test in `deploy-ops.test.ts`, deploy smoke |
| 8 | be+mobile | Mobile parity rows not green | `apps/mobile/docs/feature-parity.md` table rows by status (measured 2026-11-30, `scripts/gates/coverage-inventory.mjs`): **119 implemented, 4 simulated (⚠️), 3 unsupported (🚫), 2 device-verification pending (🧩), 1 external-config-blocked push row (🔗)** — 129 rows total, all disclosed (simulated plagiarism/AI scan, labs runner, intelligence suggest, retired university/sync/payment) | implemented count (may only grow), others (may only shrink) | no change needed unless a backend entity appears; the inventory gate ratchets it |
| 9 | web | Narrow-width text clipping (320 to 390px) | CI Product sweep full lanes on `cd8bdeca` (run `46470757767`): 2690 P2 findings = RADIUS_OR_SHADOW 2002 (token inventory, not a defect) + DENSITY_CROWDING 678 + TEXT_CLIPPED 10. All 10 TEXT_CLIPPED are one defect: the notifications row at 320px, body column 51px wide (scrollW 71 > clientW 51) | TEXT_CLIPPED count; DENSITY_CROWDING at 320 to 390 (46 of 678) | TEXT_CLIPPED 10 to 0; read the 46 narrow-width crowding rows next | `sweep.ts` P2 counts logged in the ledger per run |

## Checked, no gap (evidence)

- **Route-change announcements**: `AppShell.tsx` sets `document.title` per route and restores orphaned focus (comments cite WCAG 2.4.2). Pin with a probe only if item 4 lands.
- **RTL arrow semantics**: keyboard handlers already invert in RTL (`primitives/index.tsx` tabs, `VideoPlayerChrome.tsx`). Directional glyph usage (ArrowLeft 89, ChevronLeft 56) follows the "forward is left" convention; no mirrored-wrong case measured.
- **200% zoom**: `probe-zoom.ts` exists and passes in the ux job; the only gap is item 4 (not run on push).
- **FK indexes**: Neon EXPLAIN on 7 hot shapes under 3.7 ms (`r380/SERVICES.md`). No migration is justified.
- **Fonts and images**: fonts split by unicode-range; `uses-responsive-images` and `modern-image-formats` score 1. No change.

## Execution order

1. Item 1 and 2 measurement batch (workflow only, no deploy): save Lighthouse reports as an artifact, read the top opportunities on the CI runner.
2. Item 3 profiling locally (query counts, p99 before).
3. Item 6 and 5 (ratchets, low risk, no deploy when tests/docs/scripts only).
4. Item 4, 7, then the fixes that items 1 to 3 justify.
5. Pushes are batched. Vercel free plan: 100 deploys per day; `ignoreCommand` and the deploy path filter skip test and docs-only pushes.

Hard rules: main never red, no gate weakening, additive migrations only, zero-trace, no secrets.

## Batch 2 progress

- Item 3: independent dashboard reads parallelized. c=1 at simulated +8ms RTT median
  171.8 to 131.7 ms. Query count remains 21. The c=20 p99 target is still open:
  512 to 524 ms in this run, with unchanged teacher route varying 521 to 651 ms.
  See `evidence/dashboard.md`; no production p99 improvement is claimed.
- Item 6: unusedExports 18 to 0, unusedFiles 1 to 0, unusedDevDependencies 1 to 0,
  unusedExportedTypes 212 to 210. Duplication remains 242. Seven export findings
  were existing r325 flow fixture consumers missing from knip's entry set.
- Items 1/2: run 46476059092 passed but artifact upload omitted the hidden directory.
  The uploader now opts into hidden files; reports must be recollected after push.

- Item 4: keyboard, zoom, reduced-motion and forced-colors now path-filtered on push.
  Local probes: keyboard journeys clean, zoom 8 cells clean, forced-colors 6 cells clean,
  reduced-motion 2 cells with 0 gate findings. Slow-3G remains weekly/dispatch only:
  landing paint 12,547ms exceeds the unchanged 12,000ms gate. Do not enable this
  on push until the performance item resolves; no existing gate is weakened.
- Item 7: frame-ancestors and form-action self added to both serving surfaces;
  inline React style props prevent removal of unsafe-inline without further work.
