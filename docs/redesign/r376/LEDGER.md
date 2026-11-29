# r376 — LEDGER (local web agent)

Base: `origin/r369/new-identity` @ `4169fa27` (the identity branch is not on
the remote → base rule went to `r369/new-identity`; round 1 was **not**
integrated, so work continues on `r374/web-learning-polish` after
`git merge origin/r369/new-identity`, commit `3787de5e`).

NEXT: nothing pending in the local agent's zone. R5 (Lighthouse/fonts/AVIF) and
R7 (knip/jscpd/madge + ratchet re-baseline) are open and documented in
`REPORT.md` §limitations; CI wiring is requested in `REQUESTS-FOR-REMOTE.md`.

| slice | what | state |
|---|---|---|
| S0 | base merged, `docs/redesign/r376/**` scaffolded | done |
| S2 | `sweep.mjs` — route universe from `routes.ts`+`App.tsx`, roles via `installMockApi`/`seedSession`, axe AA, CLS, targets, numerals, JSON report, sharded, `--browser`, `--route=a,b` | done |
| R1 | `/auth` 320 wrap · `/__design` stage + clip · `/about` inline-link floor · `/__brand` code token · cursor layer clip · `/help` re-measured clean | done (0 P0) |
| R2 | chrome vs obstruction · off-canvas text · `.teacher-verified` rule · 44px floors outside media queries · `EmptyState`/`ErrorState` titles are `<h2>` | done |
| R3 | mastery vocabulary in the KPI band, «وسام»→«إنجاز», calm copy; `copy-lint.mjs` + vitest gate (0 violations) | done |
| R4 | per-route title/description/canonical/og on 6 public pages; `/app-download` canonical; FAQPage JSON-LD on `/help`; `check-meta.mjs` | done |
| R5 | measured: bundle 852.9 KB gz, entry 50.8, pdf 95.4; CLS 0.04 landing. Lighthouse/font subsetting/AVIF | **not done** |
| R6 | `--browser=webkit` supported; WebKit installed. Firefox | **not installable here** |
| R7 | knip/jscpd/madge, ratchet re-baseline | **not done** (tools not installed) |
| R8 | copy-lint test, R305 pins reconciled, DESIGN.md r376 section + §9 correction, REPORT/READY/REQUESTS | done |

Gates at hand-off: `tsc -b` clean · build pass · bundle PASS (852.9/878) ·
tokens/colors/raw-css/motion/icons/csp PASS · zero-trace PASS · vitest
**3047/3047 in 254 files** · copy-lint 0 · sweep numbers in `READY.md`.
