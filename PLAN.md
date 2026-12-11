# r413 plan — world-class look, motion, feel, speed

Judged by viewed pixels and measured numbers, not by gates.

## Ranked tracks (impact × reach)

1. **T1 · Landing 3.0** — signature hero moment (done in wave 1: the
   interactive mastery path), then a scroll narrative that resolves each role's
   problem in view, a tight rhythm (no band over ~140 px), phone composition.
   *Visible target:* a visitor can try one thing in the hero and each section
   ends on content.
2. **T6 · Performance users feel** — split the entry CSS by page family,
   cut the react entry scripting, cut dashboard TBT. *Target:* production
   mobile `/` perf ≥ 0.92, LCP ≤ 2.0 s, TBT ≤ 300 ms, CLS ≤ 0.05.
3. **T4 · Flagship screens** — student dashboard, mastery matrix, lecture
   player, exam, teacher grading, admin/owner dashboards. Two variants each,
   pick one, finish states + dark + 360/390/430. *Target:* rubric ≥ 9.
4. **T3 · Motion 2.0** — shared-element list → detail, FLIP reorders,
   skeleton → content, KPI tickers, sheet physics; every motion with a viewed
   strip and a reduced-motion twin.
5. **T2 · Illustration family** — ~16 original scenes on one grammar, reused
   for empty/error/success; OG and PWA art generated from them.
6. **T5 · Interaction grammar** — one button/input/dialog/toast language,
   ⌘K palette, undo, focus-visible everywhere. *Target:* 0 dead clicks,
   0 targets < 44.
7. **T7 · Finish** — 2× crop pass on the 20 most-used screens, AA everywhere,
   forced-colors and 200 % zoom sane.
8. **T8 · Channels** — email templates, PWA install/offline, Expo parity.

## Method per wave
Measure (audit + screenshots) → fix the lowest thing → view the before/after →
ship to `main` when the built app smokes clean.

## Current numbers (measured)
- Landing overlap audit: 0 findings at 320–1920, both themes.
- Production mobile Lighthouse (r411 baseline): perf 0.82 · LCP 2.4 s ·
  CLS 0.024 · TBT 510 ms. Re-measure after T6.
