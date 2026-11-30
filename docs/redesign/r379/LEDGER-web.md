# r379 LEDGER — WEB lane (Sub-agent A)

Base: `origin/main bc527159` (verified at start).
Worklist order: D05 → D06–D12 → WP5 crowding → Quality → Hygiene.

NEXT: D06–D12 (carry-over batch landed, below).

## Landed

- **Review carry-overs** — `SHA: (this commit)` · files:
  `frontend/src/styles/shared/design.css` (duplicate `.r323d-section`
  merged: `overflow-x: clip` folded into the first block, second block
  deleted, its comment kept; stylelintErrors 1→0),
  `frontend/package.json` (+ root `package-lock.json`) — `stylelint` pinned
  exact `16.26.1` (version `npx -y stylelint@16 --version` resolves today),
  `lint:css` now the local binary (behavior identical, same
  `.stylelintrc.json`), `docs/adr/ADR-0005-r379-decisions.md` +
  `docs/redesign/r379/SERVICES.md` (lead-commit trace reword: retired
  names removed from 5 sentences — zero-trace RED on main was theirs,
  not this lane's; no branch/tag touched, see HANDOFF note).
  - density pins: already at `frontend/tests/unit/density.test.ts`
    since the D05 landing (no `src/lib/density.test.ts` exists) —
    re-proven now: `TZ=UTC npx vitest run tests/unit/density.test.ts`
    → 19/19 collected and green (lead's review note predates the
    landed path).
  - Gates: `tsc -b` 0 · `eslint` 0 · `npm run build -w frontend` 0 ·
    `check-bundle-size` 860.0 KB gz PASS · `tokens:check` PASS ·
    `zero-trace` PASS (after the 2-doc reword) · colors/raw-css PASS ·
    stylelint-gate GREEN (errors 0 = baseline; counts
    importantDeclarations 532→61, rawZIndex 72→53, rawHex 25→24 —
    lead re-pins `scripts/gates/stylelint-baseline.json`, untouched
    here) · density 19/19 · copy-lint 387 files 0 · check-meta 0
    findings · r376 sweep touched cell `/__design` (guest,
    7 widths × 2 themes = 14 cells): P0 0 · P1 0 (P2s are the standing
    D09 target-44 / D11 multi-h1 inventory + 8 crowded, handled in the
    D06–D12 batch; no overflow/clip regression from the merge).

- **D05 sweep upgrade** — `SHA: (هذا الـ commit)` · files:
  `frontend/src/lib/density.ts` (new: container geometry, density
  arithmetic, crowding thresholds 22 text/viewport + 70 elements/screen,
  ranking), `frontend/tests/unit/density.test.ts` (19 pins),
  `docs/redesign/r376/probe-page.js`, `docs/redesign/r376/sweep.impl.mts`,
  `docs/redesign/r376/sweep.mjs` (doc), `docs/redesign/r376/check-meta.mjs`,
  `scripts/audit/p4/sweep.ts` (incl. per-lane `density-<lane>.json`),
  `docs/redesign/r379/evidence/{r376-smoke-d05,density-ADMIN.sample}.json`.
  Evidence (local `vite preview :4173`, production build):
  - container rule proven: `/student/courses` → `content`, 1.78 screens
    @390 (was blind ~1.0 document height); `/` → `document`, 28.79 screens.
  - p4 sweep: `/student/courses` 390 calm (16.3 text) / 1440 crowded
    (30 text, 106 elements); `/admin/dashboard` ADMIN lane 66 cells
    (light): P0 0 · P1 0 · 28 crowded; exit 0. Full evidence:
    `docs/redesign/r379/evidence/density-ADMIN.sample.json` (densest:
    `/admin/analysis` @1440 47.6 text/viewport; emptiest:
    `/institution/councils/council_1/meetings/meeting_1` @390 8.3).
  - r376 smoke (14 cells): P0 0 · P1 0 · exit 0; `densityByRole` present
    with densest/emptiest per role (evidence `r376-smoke-d05.json`).
  - check-meta: 12 public routes clean, h1×1 everywhere, density logged
    (all calm).
  - Gates: `tsc -b` 0 · `eslint frontend/src backend/src` 0 · frontend
    vitest 3085/3085 (density 19/19) · `npm run build -w frontend` 0 ·
    `check-bundle-size` 860.2 KB gz PASS · `tokens:check` PASS ·
    zero-trace PASS · colors/raw-css/motion/csp PASS · copy-lint
    387 files 0 violations.
  - Decisions (measured, not assumed): minGap is INK unions (list rows
    read their padding, not box-gap 0 — landing gap 0→13px, now calm);
    the gap is a reported triage number, never a crowding verdict (KPI
    number-over-label stacks read 0px by design; `/admin/dashboard` @390
    calm at gap 0). scrollWalk now walks `.content` (lazy/IO below the
    fold fire on role pages).
