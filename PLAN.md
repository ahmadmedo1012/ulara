> Superseded 2026-12: the r413 plan below is historical (full text preserved in git history). Live state: `docs/audits/20261212/STAGE2-LEDGER.md` · contract: `AGENTS.md` · index: `docs/README.md`.

# r413 plan — world-class look, motion, feel, speed

Judged by viewed pixels and measured numbers, not by gates.

## Ranked tracks (impact × reach)

1. **T1 · Landing 3.0 — DONE (waves 1–2).** Signature hero moment (the
   interactive mastery path), one band cadence (measured ink gaps 126–150 px
   at 1440, 87–107 px at 390, was 200–235), the role story naming both poles
   («قبل / بعد أُلارا»), and a phone variant that reads words → before → after
   with no pinned hijack. *Still open under T1:* the live fixture demo beyond
   the mastery path, and the mega footer.
2. **T6 · Performance users feel — landing part DONE (wave 3).** The first
   fold no longer waits for the reveal engine: production mobile `/` perf
   **0.80 → 0.95**, LCP **4.3 s → 0.8–1.0 s**, TBT 220–240 ms, CLS ≤0.005.
   *Remaining:* entry CSS 104.6 KB gz split by page family (landing critical
   ≤~40 KB), student-dashboard TBT ≤350 ms (needs an authed Lighthouse run).
3. **T4 · Flagship screens — matrix (wave 4) and student dashboard
   (wave 5) DONE.** The dashboard now shows its learning body open
   (courses, gaps, grades read as an empty sheet before), wraps a row on
   its own container, and its KPI chips read whole. *Matrix detail:* The matrix now
   opens with the **mastery atlas**: one 100% bar per course split by the five
   levels, the concept total beside the name, a direct-label line, and a row
   that jumps to its heat block. Shipped to production and driven there at
   1440/390 in both themes (0 console errors, 0 failed requests); pending,
   error and empty states forced locally. *Remaining:* lecture player,
   exam, teacher grading, admin/owner dashboards — two
   variants each, pick one, finish states + dark + 360/390/430. *Target:*
   rubric ≥ 9.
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
- Production mobile Lighthouse `/` (after T6 + T4): perf **0.96** ·
  LCP **0.88 s** · CLS **0.004** · TBT **206 ms** · a11y **1.0**.
- Matrix atlas on production: 1 course, 8 concepts, row jump lands the block
  at 140 px (390) / 307 px (1440); level filter dims 6 cells.
- Student dashboard on production (wave 5): courses, gaps and grades read
  open; gap rows hold one line in the 345 px rail; 0 console errors and 0
  failed requests at 1440/390 in both themes. Production mobile `/`
  Lighthouse after wave 5: perf **0.95** · LCP **884 ms** · TBT **227 ms** ·
  CLS **0.004** · a11y **1.0**.
