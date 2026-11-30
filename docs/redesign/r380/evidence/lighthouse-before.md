# r380 — Lighthouse baseline (mobile) — BEFORE

Instrument: `lighthouse@12.8.2`, Chromium from the Playwright cache, `--form-factor=mobile`
+ `--throttling-method=simulate` (Lighthouse mobile profile), 4 categories, 3 runs per URL,
**median** reported. Target: production `https://ulara.vercel.app` at `main` = `d9755370`
(same code as `210cdaa1`), 2026-11-30T08:4xZ. Raw JSON: `docs/redesign/r380/evidence/lighthouse/*.json`.

| page | perf | a11y | best-practices | seo | FCP | LCP | TBT | CLS | transfer |
|---|---|---|---|---|---|---|---|---|---|
| `/` | **94** | **100** | **100** | **100** | 1837 ms | 2138 ms | 155 ms | 0.0001 | 436 KB |
| `/about` | **96** | **100** | **100** | **100** | 1916 ms | 2216 ms | 130 ms | 0.0448 | 468 KB |
| `/help` | **97** | **100** | **100** | **100** | 1842 ms | 2142 ms | 10 ms | 0.0000 | 402 KB |
| `/auth (via /login)` | **93** | **98** | **96** | **92** | 1872 ms | 2877 ms | 19 ms | 0.0004 | 431 KB |

**One flaked run (reported, not hidden):** `/about` run 3 aborted with
`NO_NAVSTART` ("Something went wrong with recording the trace over your page
load") — a known Lighthouse/Chromium flake, not a site signal. The two valid
`/about` runs measured 97 and 96, so the table reports **96**.

## Per-run spread (instability check)

- `/` perf: 95 / 94 / 94 — a11y 100 / 100 / 100, seo 100 / 100 / 100
- `/about` perf: 97 / 96 / 0 — a11y 100 / 100 / 100, seo 100 / 100 / 100
- `/help` perf: 96 / 97 / 97 — a11y 100 / 100 / 100, seo 100 / 100 / 100
- `/auth (via /login)` perf: 93 / 92 / 94 — a11y 98 / 98 / 98, seo 92 / 92 / 92

## Failing audits (all pages)

- `/` → none
- `/about` → none
- `/help` → none
- `/auth (via /login)` → accessibility:heading-order, best-practices:inspector-issues, seo:canonical

## Opportunities (`/`, run 1)

- `unused-javascript`: ~150 ms, ~43 KB

## What this baseline says (measured, not inferred)

- The public pages are already in good shape: perf 93–97, a11y 100 on three of four, TBT ≤ 155 ms, CLS ≤ 0.045.
- `/auth` is the outlier: LCP 2877 ms (vs 2138 ms on `/`), a11y 98, best-practices 96, SEO 92.
- `/auth` a11y 98 → `heading-order`: the shared footer column titles were `h3` under the page `h1` (skipped `h2`).
- `/auth` SEO 92 → `canonical`: the document shipped the homepage canonical, so `/auth` declared itself a duplicate of `/` (Lighthouse explanation verbatim: «Points to the domain's root URL (the homepage)»).
- `/auth` best-practices 96 → Chrome DevTools issue «Content security policy»: the CSP `script-src` uses hashes only; Lighthouse suggests `'unsafe-inline'` for legacy browsers. **Not changed** — adding `unsafe-inline` would weaken the shipped policy; the suggestion targets pre-hash browsers only.
- `/` transfer 436 KB with one opportunity left: `unused-javascript` ~43 KB / ~150 ms (route-split residue).

Both real defects are fixed in the same round; the re-measurement lives in `lighthouse-after.md`.
