# W12 vitals + W8 transitions — measured

## Web vitals (emulated 390 phone, +35 ms/request per asset, light theme, reduced-motion: no-preference)
| route | LCP | CLS |
|---|---|---|
| / (landing) | **0.38 s** | 0.024 |
| /colleges | **1.02 s** | 0.023 |
| /auth | **0.42 s** | 0.000 |
| /student/dashboard | **1.66 s** | 0.023 |
| /teacher/dashboard | **1.67 s** | 0.024 |

All inside the budgets (LCP ≤ 2.5 s, CLS ≤ 0.1). The residual ~0.023 CLS on shell routes is the quiet font-swap + shell mount shift — no action (within budget).

## W8 transitions (r353 route-transition e2e, hermetic)
5/5 green, including the reduced-motion pin (strips never render; the dashboard is pixel-visible without any pt animation) and the dashboard→schedule internal navigation replay. Back/forward scroll restoration rides the same r353 contract (covered by the suite's route-mark seat).

## W2 long-frames trace (follow-up recorded)
The landing@390 swipe long-frames trace (dev-only CDP timeline, in-session) attributes the cost to main-thread JS inside the main bundle during swipe + raster/layerize churn — stack symbolication needs the devtools trace tooling and is recorded as the next W2 step (the pop-in pain itself is verified dead: pops=0 on all 12 cells).
