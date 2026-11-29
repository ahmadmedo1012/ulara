# r376 — LEDGER (local web agent)

Base: `origin/r369/new-identity` @ `4169fa27` (no `heron-identity` on the remote →
base rule went to `r369/new-identity`; round 1 was **not** integrated, so work
continues on `r374/web-learning-polish` after `git merge origin/r369/new-identity`).
Round 2 deliverables live in `docs/redesign/r376/**`.

NEXT: build + run the sweep (public matrix), then R1 leftovers.

| slice | what | state |
|---|---|---|
| S0 | base merged (`3787de5e`), `r376` tools scaffolded | done |
| S2 | `sweep.mjs` (route universe derived from `routes.ts` + `App.tsx`, hermetic roles via `installMockApi`/`seedSession`, axe AA, CLS, targets, numerals) | done — run it |
| R1 | `/help` lazy panel, `/__design` banner, `/about` @320 | todo |
| R2 | whole-product triage | todo |
| R3 | learning UX + `copy-lint.mjs` | todo |
| R4 | public information architecture + meta | todo |
| R5 | performance | todo |
| R6 | webkit/firefox + scroll frames | todo |
| R7 | knip/jscpd/madge + patterns | todo |
| R8 | tests + docs + READY | todo |
