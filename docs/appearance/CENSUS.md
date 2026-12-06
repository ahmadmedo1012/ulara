# Census W0 — ranked by severity × traffic (measured 2026-12-05, main 29c8f9ee + slice 1)

Instruments: p4 sweep --slice (28 cells: landing + 1/role + /institution × 390/1440 × light/dark), reveal-pop probe (12 cells, CDP touch swipe+fling at 4× CPU), delta tool (66 cells pixel diff), W0 vision pass (5 key screenshots read and described).

## Ranked findings
| # | severity | finding | instrument evidence | lane |
|---|---|---|---|---|
| 1 | P1 | landing@390 swipe: 18 frames >50 ms (2.55/1000px — budget ≤2) | reveal-pop probe | W2 (next slice: trace during-swipe long frames) |
| 2 | P1 | student/dashboard@1440 swipe: 4.39/1000px | reveal-pop probe | W2 |
| 3 | FIXED-ON-MAIN (verified) | pop-in-on-stop: pops=0, hiddenAtEnd=0 on all 12 cells | reveal-pop probe | W2 done ✓ |
| 4 | P2 | 28 RADIUS_OR_SHADOW advisories (slice cells) | sweep density-slice.json | W3 (ground/pattern vocabulary pass) |
| 5 | P2 | 16 DENSITY_CROWDING advisories | sweep | W9/W10 |
| 6 | P0=0, P1=0 on overflow/blank/clip/tap-target | clean | sweep | — |
| 7 | p95 ≈33 ms floor at 4× CPU (all cells) — improved from the ~50 ms r394-era reading; the ≤24 ms budget stays red, not worsened | reveal-pop probe | W12 |
| 8 | 404 art "small drawing in big arch" + orphaned ؟ — FIXED in slice 1 (10.0% delta) | delta tool + vision | W11 ✓ |
| 9 | landing hero quick-index flat hairline table — FIXED in slice 1 (station-index ornament, 3.6–9.0% delta) | delta tool + vision | W4 ✓ |
| 10 | week-strip day labels clipped «الثلاثاء» at 390 — FIXED in slice 1 (short forms) | vision | W9 ✓ |

Vision pass notes (what a person sees in one second): landing = quiet warm paper hero, strong Baloo H1 with amber underline, hairline fact rows now carrying the station ornament; 404 = scene now fills its arch; student dashboard = calm dark live-now card, ruler motif, week strip readable.
