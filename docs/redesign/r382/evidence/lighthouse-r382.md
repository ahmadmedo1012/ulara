# r382 — Lighthouse CI valid reports (run 46486805349, first green after L1 fix)

Artifact `lighthouse-reports` 4,520,056 B (9 LHR JSON, no runtime errors). CI runner (ubuntu-24.04), mobile, 3 runs/URL, median-of-3 aggregation.

| URL | perf runs | perf median | a11y | best-practices | seo | LCP (ms, runs) | TBT (ms, runs) | unused-JS (B) |
|---|---|---|---|---|---|---|---|---|
| `/` | 0.83 / 0.95 / 0.97 | **0.95** | 1.0 | 1.0 | 1.0 | 1065 / 785 / 1084 | 661 / 229 / 152 | 46,925 |
| `/about` | 0.99 / 0.99 / 0.96 | **0.99** | 1.0 | 1.0 | 1.0 | 2119 / 2113 / 2711 | 41 / 20 / 17 | 33,038 |
| `/help` | 0.98 / 0.98 / 0.99 | **0.98** | 1.0 | 1.0 | 1.0 | 2267 / 2263 / 2113 | 23 / 30 / 20 | 33,450 |

vs the r380 CI baseline (0.80 / 0.85 / 0.84, run 46458313550): **+0.15 / +0.14 / +0.14**. (Different lighthouse bundle than r380 — scores are not strictly comparable; what matters is the same-runner floor semantics.)

Floor decision (measured): performance minScore **0.75 → 0.85**. Rule carried from r380 (floor = lowest median − 0.05 would give 0.90), widened to −0.10 because `/` shows real run spread (0.83–0.97): a 0.90 floor would flake-fail on two soft runs. 0.85 holds every observed median with margin and requires a *median* (aggregation), not a single run. Next raise only after two more green CI runs with medians ≥ 0.90.

Raw LHR JSON stays in the CI artifact (retention 14 d); per-run numbers above were read from those files, not estimated.
