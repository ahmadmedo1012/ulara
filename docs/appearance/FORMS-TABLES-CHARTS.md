# W9 — forms, tables, charts: measured verdicts

## Forms audit (instrument: computed-style + a11y association walk, 390px, 5 form routes)
/auth · /auth/register · /auth/forgot · /student/settings · /teacher/settings — **0 findings**: every input/select/textarea has an associated label (for/aria-label/label-wrapping), font-size ≥16px (the iOS focus-zoom floor), targets ≥44px, email inputs carry autocomplete. The r305/r319 floors hold everywhere.

## Tables → cards at ≤768px
- /student/courses@390: the table FITS its container (348/348, overflow-x auto) — no page overflow.
- /owner/users@390: the two "collapsed" (1px) tables are the **visually-hidden AT mirrors** of the card/list views (the honest-data pattern) — a detector false-positive on the standard visually-hidden clipping; the visible surface is the card composition (105 KB full capture, content visible).
- The slice sweep (28 cells incl. all role shells) reports page-overflow P0=0 — no table breaks out of its container anywhere.

## Charts
ULChart is tokens-only by contract (`var(--accent)/var(--gold)/var(--chart-grid)/var(--chart-text)`, light+dark) — the calm academic chart language is enforced at the component level; no decorative colour enters a chart.
