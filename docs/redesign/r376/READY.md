# READY — r376

**R376-FINAL** — head `577f63cf`

Branch: `r374/web-learning-polish` (round 1's branch: the remote never
integrated it — `git merge-base --is-ancestor origin/r374/... origin/r369/...`
was false — so the round merged the base instead of opening a new branch).
Base merged: `origin/r369/new-identity` @ `4169fa27` → `3787de5e`.

## Gates

| check | result |
|---|---|
| `npx tsc -b` (frontend) | clean |
| `npm run build -w frontend` | pass |
| bundle gate | **852.9 KB gz ≤ 878** · entry 50.8 ≤ 92 · pdf 95.4 ≤ 110 |
| tokens / colors / raw-css / motion / icons / csp | pass |
| `scripts/brand/zero-trace.sh` | **PASS** (two r374 docs leaked the retired branch name inside their prose — removed) |
| frontend vitest | **3047 / 3047 in 254 files** |
| `copy-lint.mjs` | 0 violations · 0 warnings (also a vitest test) |
| `check-meta.mjs` | 0 findings on 12 public routes |
| `sweep.mjs --matrix=full` | **1344 cells · P0 = 0** · P1 95 · P2 578 |

## Sweep totals per role

| role | cells | P0 | P1 | P2 |
|---|---|---|---|---|
| guest | 448 | 0 | 30 | 163 |
| student | 272 | 0 | 33 | 175 |
| teacher | 168 | 0 | 16 | 112 |
| admin | 264 | 0 | 16 | 64 |
| quality | 80 | 0 | 0 | 24 |
| owner | 112 | 0 | 0 | 40 |

Baseline at the start of R2 on the same matrix: **52 P0 / 123 P1**.

Remaining P1 after the last fix batch: console errors 46 (the hermetic fixtures
answer 501 on five routes — a fixture gap), CLS 10 (`/colleges/:id`,
`/student/courses/:id`), axe 7 (one contrast node on `/__plates`).

## Performance

Measured, not re-baselined: 852.9 KB gz total (−0 net; the r374 ceiling of 878
stands), entry 50.8 KB, pdf 95.4 KB. CLS on the landing 0.0397, under the 0.1
budget; `/colleges/:id` 0.10–0.26 and `/student/courses/:id` 0.13 remain.
Lighthouse was **not** run this round, and no font subsetting or AVIF work
happened — both are named as open work in `REPORT.md` rather than claimed.

## What the remote agent must do

1. Merge `docs/redesign/r376/**` + the `frontend/**` diff. No behaviour,
   permission, session or API contract changed; the mobile/back-end zones were
   never touched.
2. Wire the CI job described in `REQUESTS-FOR-REMOTE.md` §1 (path-filtered to
   `frontend/**`): copy-lint → check-meta → sweep.
3. Port the r374/r376 LevelBadge + vocabulary to mobile (§2), and note the
   «وسام/المستوى» strings still in `apps/mobile`.

## Honest residual

- WebKit cannot launch in this sandbox (missing system libraries, no root);
  Firefox could not be installed. Cross-engine verification did **not** run —
  `--browser=webkit|firefox` is wired and ready where the browsers exist.
- `knip` / `jscpd` / `madge` and the web ratchet re-baseline were **not**
  performed (tools not installed inside the time box; no baseline was
  hand-edited, which is the safe failure).
- `EmptyState`/`ErrorState` titles are now `<h2>`: the visible rhythm is
  unchanged (`margin: 0`), but any consumer that assumed a `div` should check.
