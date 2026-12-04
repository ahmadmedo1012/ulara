# r389 QUEUE (ordered; owners: A / B / lead)

| # | item | owner | status |
|---|---|---|---|
| Q0 | Phase-1 study matrix (12 dimensions, /tmp only) | lead | DONE (initial pass) |
| Q1 | Graphic-system seats (atmosphere/pattern/shape/divider) | lead | DONE (M1) |
| Q2 | Landing sections A-lane slices (per §7 order) | A | DONE (S1/S2/S3) |
| Q3 | Public pages + auth | A | DONE (all families) |
| Q4 | Icon system + charts + state art | B | DONE (integrated) |
| Q5 | Role pages graphic headers/cards/empty states | B | PARTIAL (78/81 PageHeader seats + 10 raw teacher headers + Settings carry `.page-glyph`; 3 public headers (colleges x2, vision) left without a glyph, not yet done) |
| Q6 | Shell graphics | B | DONE (contract-bounded; shell CSS guarded by r325 literals) |
| Q7 | Dark-mode parity pass | B | DONE (seats ride `[data-theme='dark']` tokens; Pixel baselines cover dark) |
| Q8 | OG/social/app icons/favicons | A | DONE (social card + OG + preloader + offline) |
| Q9 | Graphics performance pass | lead | DONE (bundle 865.4/878 gz measured) |
| Q10 | Second comparison round + blind re-score | lead | NOT DONE (blind second reader never ran; see FINAL.md) |

## Consistency-census baseline (harmony-audit, before)
radii 7→≤5 · shadows 13→≤3+accent · icon boxes 13→∈{16,20,24,32} · icon strokes 5→1 · off-token colours 4→0 · pureBWLeaks 7→0 · nearDuplicateSeats 54→↓. After-numbers land at each milestone (see FINAL.md).
