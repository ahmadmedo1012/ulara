# ULARA r397 — Scorecard (`SCORECARD.md`)

| Metric | P0 Baseline (`aeb444dd`) | Target (r397) | Current | Status |
|---|---|---|---|---|
| `sweep.mjs --matrix=full` P0 | **0** (1344 cells) | **0** | 0 | pass |
| `sweep.mjs --matrix=full` P1 | **31** (`target-24`: 16, `axe`: 14, `cls`: 1) | **0** | 31 | open |
| `sweep.mjs --matrix=full` P2 | **394** (`crowded`: 302, `bounced`: 78, `fonts`: 14) | **<= 118 (>= 70% reduction)** | 394 | open |
| `axe` serious / critical | 0 (a11y-gate public) | **0 serious/critical everywhere (AA)** | — | pending |
| Lighthouse mobile Perf (`/`) | pending | **>= 90** (T0/T1 baseline) | — | pending |
| Lighthouse mobile A11y | pending | **>= 98** | — | pending |
| Lighthouse Best-Practices | pending | **>= 95** | — | pending |
| Lighthouse SEO (public) | pending | **>= 95** | — | pending |
| CWV (LCP / CLS / INP) | pending | **<= 2.5s / <= 0.05 / <= 200ms** | — | pending |
| Bundle: Entry JS | 46.9 KB gz (cap 92 KB) | **<= 92 KB gz** | 46.9 KB | pass |
| Bundle: Authed / Total (excl. Exp) | 850.6 KB gz (cap 878 KB) | **Within existing ceilings** | 850.6 KB | pass |
| Bundle: Experience lazy chunk | N/A | **<= 350 KB gz** (documented ceiling) | — | pending |
| CSS `!important` count | 62 (`stylelint-baseline.json`) / 109 raw grep | **<= 40** (each justified) | 62 / 109 | pending |
| CSS `rawZIndex` / `rawHex` / `stylelintErrors` | 53 / 24 / 0 | **<= baseline (downward ratchet)** | 53 / 24 / 0 | pass |
| `copy-lint.mjs` violations / warnings | 0 / 0 | **0 / 0** | 0 / 0 | pass |
| `tokens:check` / `logo-gate` / `csp-hash` | PASS | **PASS** | PASS | pass |
| `docs/` tracked size | 99,752 KB / 102,400 KB | **<= 102,400 KB (<= +5 MiB/push)** | 99,752 KB | pass |
| Experience Fidelity Index (EFI) | N/A | **>= 90 / 100** | — | pending |
