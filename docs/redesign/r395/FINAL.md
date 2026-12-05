# r395 FINAL — «أسطح المنتج» (DRAFT until round close)

`R395-FINAL` — head SHA: (written at round close).

## Per-family before/after (updated as families close)

| family | north-star | before report | after report | reviewer round / score | instrument numbers |
|---|---|---|---|---|---|
| student | `NORTH-STAR/student.md` (A, 58062cb7) | `student-before.md` (afcd025a, 14 routes × desk/phone) | in progress | **round 0 baseline: 6.5/10** (B, ROUND0-student-baseline.md — ranked 40+ gaps: honest-data cluster, voice/copy cluster, bidi/LTR class) + fixes flowing (c96a2a51 capture-artifact proof, 8d0d41dd recompose slice 1) | sweep P0 fixes landed (83af4d5a); r395-paper e2e 3/3; unit 15/15 |
| teacher remainder | pending | ROUND0c: **7.5/10** (26-route pre-baseline) | pending | round 1 at close | cross-family: protected-LTR prose, hollow notice cards, chip-row clip |
| admin | pending | ROUND0c: **7.5/10** | pending | round 1 at close | same cross-family items |
| quality | pending | ROUND0c: **7.0/10** | pending | round 1 at close | «68%/61%» notice LTR runs |
| owner | pending | ROUND0c: **7.5/10** | pending | round 1 at close | same |
| institution | pending | ROUND0c: **7.5/10** (detail routes residual) | pending | round 1 at close | same |

## Lead workstreams (closed slices)

- **Data-viz language** — CHART-LANGUAGE.md; ULLineChart + ULDonut + ChartState + shared geometry (48f998d2), 8 tests; ui-ux-pro-max chart-domain rows.
- **Paper kit (print/brand)** — PrintDocHost + certificate/transcript/schedule + AcademicSeal (5be0de36), 7 tests; honesty contract pinned.
- **Mobile lane** — DROPPED by owner ruling mid-round; audit findings handed to r396 (HANDOFF #0-a).

## What the owner folds in at merge time

See HANDOFF.md rows + PIXEL-IMPACT.md (re-measure `student-*`, `admin-dashboard-*`, `owner-activity-*` pixel baselines when A's recompositions land).

## NOT done (honest; external blockers only)

- `/institution/:id` detail routes uncaptured in the round-0c baseline (needs seeded fixture ids for the detail params — the reviewer's instrument needs new fixture seats; recorded as the baseline's residual, not a family skip).
- Instrument note for the owner: sweep CLS readings on the vite-dev server are NOT representative (module latency inflated 0.18→0.24 phantom); the official numbers come off the built bundle via vite preview (CLS @768 measured 0.0236 after the reserved-seat fix). The sweep probe itself may want a settle-wait before its axe pass (the reveal-transient false contrast pairs) — probe scripts are `scripts/**` (integrator's seat), request recorded here.
- Per-family round-1 re-reviews, ui-ux-pro-max checklist rows and the AFTER reports for the families still in flight — updated as they close (this list shrinks to empty or externally-blocked-only at round close).
