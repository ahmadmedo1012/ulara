> Superseded 2026-12: the r413 wave log below is historical (full text preserved in git history). Live state: `docs/audits/20261212/STAGE2-LEDGER.md` · index: `docs/README.md`.

# r413 · wave log (rewritten each wave — ≤30 lines)

`main` = the dashboard body `3d391c3a` · working branch `world/r413`
Tags: `pre-wave0` `33087555` · `pre-wave1-r413` `2788d4ae` · `pre-t1-r413`
`b24765d8` · `pre-t6-r413` `86c76a69` · `pre-t4-r413` `ee25ece4`

## Waves 1–3 (done, verified)
- Hero mastery path (draggable 20-station card, 44px, keyboard, RTL);
  T1 band cadence 200–235px → 126–150px at 1440 / 87–107px at 390.
- T6 first fold paints: production `/` perf 0.80 → 0.95, LCP 4.3s → 0.8–1.0s.

## Wave 4 — T4: the mastery atlas (matrix page), shipped and verified
- One 100% bar per course split by the five levels, concept total beside
  the name, a direct-label line, a row that jumps to its course block.
  Production (student@test.ly) 1440/390, light+dark: 0 console errors,
  0 failed requests, row jump lands the block, level filter dims 6 cells.
  Production `/` Lighthouse: perf 0.96 · LCP 0.88s · TBT 206ms · CLS 0.004.

## Wave 5 — T4: the student dashboard shows its body (pushed to main)
- The learning band (مقرّراتك، فجوات الإتقان) and the grades band were
  born folded into 44px bars — the dashboard read as an empty sheet.
  They now render open; the two learning ones dropped their disclosure
  wrapper (the SectionBar already names them, counts, and links).
- Narrow-column fix found by looking: the gaps rail is ~345px, so a row
  squeezed its title one word per line under a fixed trailing cluster.
  Rows now wrap on their container (14ch text basis) — courses unchanged.
- The pending-assignments KPI delta wrapped its clock onto a second line
  and left a lone «ص»: the cell carries the glance («بعد 3 أيام»), the
  Today list keeps the exact clock, clock and marker tied by NBSP.
- Looked at 1440/390/430/360, light+dark, 0 console errors. tsc, 37
  dashboard unit tests, raw-css/colour/motion gates, build: green.
- Production (student@test.ly, real data) 1440/390, light+dark: both
  learning panels open, gap rows on one line (26–27px title), the KPI
  delta on one line, **0 console errors, 0 failed requests**. Production
  `/` Lighthouse after deploy: perf **0.95** · LCP **884ms** · TBT
  **227ms** · CLS **0.004** · a11y **1.0** — budgets held.

## Open
- T6 remainder: entry CSS 104.6 KB gz split by page family (landing
  critical ≤~40 KB), student-dashboard TBT ≤350ms (needs authed Lighthouse).
- T4 remainder: lecture player, exam, teacher grading, admin/owner.
- Playwright e2e cannot start in this clone (two `playwright` copies).
