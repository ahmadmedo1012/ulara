# r380 — Lighthouse (mobile) — AFTER `/auth` fixes

Same instrument and profile as `lighthouse-before.md` (`lighthouse@12.8.2`,
mobile form factor, simulated throttling, 3 runs, median). Target: production
`https://ulara.vercel.app`, now serving `buildId: 277bf6e7cf2f` (the same commit
as `main` at the time of the run, `277bf6e7`). Raw JSON:
`login-after-run{1,2,3}.json`.

| `/auth` | before | after | delta |
|---|---|---|---|
| performance | 93 | 93 | 0 |
| **accessibility** | **98** | **100** | **+2** |
| best-practices | 96 | 96 | 0 (CSP hint, deliberately unchanged) |
| **seo** | **92** | **100** | **+8** |
| LCP | 2877 ms | 2810 ms | −67 ms (noise-level) |
| TBT | 19 ms | 55 ms | +36 ms (still far under budget) |
| CLS | 0.0004 | 0.0010 | +0.0006 (noise-level) |
| transfer | 431 KB | 433 KB | +2 KB |

Per-run spread, after: perf 90 / 93 / 95, a11y 100 / 100 / 100, seo 100 / 100 / 100.

Failing binary audits on `/auth`, after: **none** in accessibility and **none**
in SEO (`canonical` audit score `1.0`). The one remaining best-practices miss is
`inspector-issues` → «Content security policy», the same legacy-browser hint the
before table explained; the policy was not weakened.

The other three URLs were not re-measured in this round: their code paths did not
change in this commit (the footer heading level and the canonical seat are shared,
and both are covered by the `/auth` measurement — the footer is the same
component). Claiming fresh numbers for them without running the tool would be
exactly what this round forbids.

**Honest reading of the perf score:** the fixes were a11y and SEO fixes; the
performance score did not move (93 → 93, inside the 90–95 run spread). The
remaining measured performance work is unchanged and lives in the before table:
`unused-javascript` ≈ 43 KB / ≈ 150 ms on `/`, and the `/auth` LCP ≈ 2.8 s that
font subsetting and above-the-fold priority would attack.
