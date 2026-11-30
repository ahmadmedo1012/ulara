# r379 LEDGER — WEB lane (Sub-agent A)

Base: `origin/main bc527159` (verified at start).
Worklist order: D05 → D06–D12 → WP5 crowding → Quality → Hygiene.

NEXT: none blocking. D05–D12 CLOSED. WP5 measured (see `CLOSEOUT.md`): phone 0/33 crowded in the ADMIN lane; 28 crowded cells are 1440-wide data tables by design. Quality items (Lighthouse, visual-regression baselines, font subsetting, webkit/firefox) carried — not measured, no numbers claimed.

## Landed

- **D11 one h1 + D12 bouncing routes** — `SHA: 2a93833c` · files:
  `frontend/src/components/patterns/PageHeader.tsx` (optional
  `headingLevel: 1|2`, default 1 — the patterns h1 is untouched
  on every real page) + `frontend/src/pages/DesignPage.tsx`
  (§10 specimen passes 2; the pf-page-title voice is class-based
  so the demo looks byte-identical). `/__design` was ONE route with
  multi-h1 on 14 cells («نظام مكوّنات أولارا» + the §10 specimen
  «مقررات الفصل»): re-sweep (`r376-d11-after.json`, 14 cells)
  reads headings 31, single h1 «نظام مكوّنات أولارا», multi-h1 0.
  D12: every bounce decided by reading the guard (no product
  behavior changes, both plausible remedies rejected):
  `/vision`, `/vision/intro`, `/document/sample.pdf`,
  `/competitions`, `/competitions/1` are INTENTIONAL auth gates —
  ProtectedRoute carries `state.from` and AuthPage resumes the
  guest exactly there (`readFromPath`), so the guest link set
  (footer · public shell · phone menu; the r170d destination
  pins) is functional; `/admin/analysis` is the documented
  5-B4 legacy redirect (nav item already removed, zero live
  links). App.tsx locks the decisions with comments at both rows.
  Small companion fix: `world.css` `button.pill` min 44 (the
  interactive Pill primitive — same scope as .filter-pill;
  span pills keep chip height). The D09 inventory probe was
  widened to scroll (below-fold controls were blind) and the
  scrolling re-census is running for the full-page delta.
  Pre-existing main-red (flagged to lead): r323 copper PENDING
  (`AnnotationsPanel.tsx:50`, tracked) + 2 GlobalSearch chord
  focus tests — all 3 fail on clean `d72ce6ac` too. Cleared 397
  untracked tsc-emit `.js` shadows this build left in the
  worktree (generated, nothing tracked).
  Gates: `tsc -b` 0 · `lint` 0 · build 0 · bundle 860.3 KB PASS
  · vitest 3088/3091 (3 pre-existing above) · stylelint 0e.

- **D09 touch targets (44px)** — `SHA: b22f3064` · files (all
  `frontend/src/styles/`): `world.css` (`.btn.sm/.btn.small` min
  36→44 — the override that re-compacted the global 44 recipe;
  `.filter-pill` min 44 on the chip rule — the teacher sort pills
  were 31px there on pages that never load training.css),
  `landing/r369-app.css` (in-table `.btn.sm` 36→44 — the dense-row
  register is retired, row actions are standalone targets),
  `components.css` (pagination 32→44; the DataSheet row-link
  hit-area idiom lifted to all widths at padding sp-3 — sp-3 is
  what actually carries a 25px row link over 44),
  `colleges.css` (leaderboard-sort: the idiom as padding sp-3 +
  delta margin — header row optically untouched),
  `player.css` (vpc-btn 40→44), `ai.css` (quick-chip 31→44),
  `training.css` (filter-pill + back-link floors), `landing/`
  `r369-shell.css` (topbar-xp 36→44 — the r347 topbar cluster
  law's last short seat), `shared/r359-grammar.css` (clickable
  DataSheet rows: td padding sp-2-5 — the 42px row-button).
  Measured (evidence `docs/redesign/r379/evidence/`, probe =
  the sweep's own rule, 288 role×route×width cells, rest-state
  1500ms dwell): 108 → 1 (the clickable `tr`), and the row-padding
  rule took that cell to 0 as well (verify run — exact routes,
  both widths: `d09-inventory-verify.json`, 0 sub-44). So 108 →
  0 with small24 0 throughout. Dwell note: at the sweep's 600ms
  dwell an entrance animation (scale ~0.84 mid-flight) fakes
  sub-44 boxes (the «إعادة المحاولة» retry read 37px at 600ms
  and its rest 44px; `d09-scale.mts`) — the register remedy is
  about boxes. Census map in the commit message.
  Gates: `tsc -b` 0 · `npm run lint` 0 · vitest 3091/3091 · build
  0 · bundle 860.2 KB PASS · tokens/colors/raw/icons/motion/csp
  PASS · stylelint-gate GREEN · zero-trace PASS · deadcode GREEN.

- **D08 thin routes (17)** — `SHA: 24ebf388` · files: product —
  `frontend/src/pages/teacher/TeacherPages.tsx` (day heads span→h2)
  + `frontend/src/styles/patterns.css` (`.tpg-day-title` resets the
  h2 UA defaults to the verbatim look),
  `frontend/src/pages/student/TrainingPages.tsx` (sr-only h2:
  «ملخّص نقاطك» strip, «إنجازاتك» + «شهاداتك» panels — leaderboard
  already had its Card h2; lesson «محتوى الدرس» + checkpoint label
  div→h2) + `frontend/src/styles/training.css` (eyebrow reset rule),
  `frontend/src/pages/exams/OnlineExamsPages.tsx` (cover sr-only h2
  «تفاصيل الاختبار» over the facts dl + result moments sr-only h2
  «نتيجة الاختبار»; answering branch already had SectionBar h2);
  instrument — `docs/redesign/r376/sweep.impl.mts` (ADMIN seeds
  `selectedInstitution`; institution `:id` resolves per entity to
  the fixture IDs `person_1/appt_1/council_1/prog_1/fac_1/
  res_proj_1/meeting_1`).
  Measured diagnosis (evidence `r376-d08-before.json`, 146 cells):
  the 9 `/institution/*` routes were NOT thin in product — the sweep
  measured the no-membership sheet (PageHeader h1 only) because the
  fixture never selected an institution, and detail cells with a
  generic `1` hit the mock's loud 501 (also by design). With the
  fixture honest, `/institution/access` settles to h1 + 4 h2 live
  (diag: `d08-diag.mts`), and the re-run (`r376-d08-after.json`)
  reads h=2–8 real structure on all nine (`/institution` 3,
  people 4, appointments 2, access 5, councils 5, meetings 6,
  programs 3, facilities 8, research 3) with P0 0 P1 0 across all
  146 cells. Product routes: schedule 1→4, achievements 1→3,
  lesson 1→2, exam-taker cover 1→2; before/after density is
  byte-identical on the four touched routes (elements/text/screens
  equal @390 — the promotions and sr-only h2s are visually inert).
  Error sheets `/500` `/403` `/maintenance` stay h=1 BY DESIGN
  (single-task documentation per the register: one message + one
  way home — ErrorSheetPage grammar, `/404` reaches h=3 only via
  the public shell; no fake headings added to an error sheet).
  Gates: `tsc -b` 0 · `npm run lint` 0 · vitest 189/189 affected ·
  build 0 · bundle 860.2 KB PASS · tokens/design/zero-trace PASS ·
  stylelint-gate GREEN · copy-lint 0 · check-meta 0 · deadcode
  ratchet green (10 at baseline, 0 regressed).

- **deadcode fix-forward** — `SHA: 8d74c50a` · files:
  `frontend/tests/unit/density.test.ts` (imports the canon —
  `CROWD_TEXT_BLOCKS_PER_VIEWPORT`, `CROWD_ELEMENTS_PER_SCREEN` +
  `ScrollContainerKind`/`ContainerGeometry`/`DensityInput`/
  `DensityMetrics` from `../../src/lib/density` — with typed fixtures
  and exact-at-vs-just-below threshold assertions; 19→21 pins),
  `scripts/deadcode/knip.json` (`ignoreDependencies: ["stylelint"]` —
  the binary-only devDep behind `lint:css`, declared used per the
  HANDOFF; `baseline.json` untouched). Main was RED: knip
  unusedExports 18→20, unusedExportedTypes 212→216,
  unusedDevDependencies 1→2. `CROWD_MIN_GAP_PX` in the brief/HANDOFF
  does not exist — min-gap is report-only by design (see density.ts),
  and no export was invented to chase it.
  Gates: `bash scripts/deadcode/check.sh` → ratchet green (10 at
  baseline, 0 regressed) · density 21/21 · `tsc -b` 0 · eslint 0 ·
  build 0 · bundle 860.1 KB PASS · tokens/design/zero-trace PASS ·
  stylelint-gate GREEN · copy-lint 0 · check-meta 0.

- **D07 /__plates dark contrast** — `SHA: (this commit)` ·
  files: `frontend/src/styles/plates.css` (extended the existing
  token-flatten op rule from tone rows to ALL `.metric` cards),
  `docs/redesign/r379/evidence/r376-plates-after-d07.json`.
  Measured root cause (axe localized): the untoned metric card's
  `.metric-change` had no color rule at all — it inherited the dark
  stage's charcoal ink (#14122b) onto the card's themed dark surface
  (#1e1b3d) at 1.11:1. Previous rounds' flattening (`--text-muted`
  on green/amber rows) never covered the default tone. `--text-muted`
  is AA in both themes — a token-pair fix, not a product-surface
  exclusion. Evidence (r376 sweep, 14 cells): axe P1 7→0, all
  widths dark; page P0 0 · P1 0 (residual P2 = specimen density,
  expected on a dev capture sheet).
  Decided against exclusion: /__plates is already journeyed by the
  product sweep (its role=guest guest cells count it), so the honest
  route is the code fix — token pair repaired at the exact source.
  Gates: tsc 0 · eslint 0 · build 0 · bundle 860.1 KB PASS ·
  design gates PASS · stylelint GREEN · zero-trace PASS.

- **D06 CLS reserve on /teacher/exams/1** — `SHA: (this commit)` ·
  files: `frontend/src/pages/teacher/ExamAuthorPages.tsx`
  (AuthorActions: while `perms.data` pend AND the status/viewer gates
  could pass, render the REAL `.exa-detail-actions` container as an
  aria-hidden 44px reserve; otherwise today's null — a strip that can
  never appear must not reserve), `frontend/src/styles/teacher/
  ds-core.css` (reserve rule: `min-block-size` + `flex: 0 0 100%`
  ≤700px so it reserves the wrapped second row the strip lands in),
  `docs/redesign/r379/evidence/r376-cls-after-d06.json`.
  Diagnosis (frame-poll instrumented, before trusting the register's
  "late block"): the skeleton swap is node-clean (no shift); the
  0.0938 shift was the AuthorActions strip mounting ~20ms after the
  template body when permissions resolved (header 222→278px,
  KPI 434→490 @320/390). A first skeleton-pad reserve was measured a
  no-op (identical sweep values) and removed in the same batch.
  Evidence (r376 sweep, 8 cells): max CLS 0.0524 @768 (was 0.1225
  @320, 0.1008 @390) — all ≤0.1 in light+dark; exit P0 0 · P1 0.
  Gates: tsc 0 · eslint 0 · vitest 3089/3089 · build 0 · bundle
  860.2 KB PASS · design gates PASS · zero-trace PASS · stylelint
  GREEN.


- **D10 one percent formatter** — `SHA: (this commit)` · files:
  `frontend/src/utils/numbers.ts` (`formatPctValue` added: the ONE
  value-scale formatter — house spelling «78.4٪», Latin digits, no
  space, same clamp/round core as `formatPercent` via shared
  `pctText`); unit pins in `tests/unit/numbers.test.ts`;
  `frontend/src/lib/format.ts` (`formatPct` DELETED — the dual-glyph
  drift source); `Sheet.tsx` KpiCell (percent units join TIGHT —
  both «%» and «٪» — killing the orphan-sign «78.4 ٪» at the
  primitive); `primitives/index.tsx` ProgressBar (now the one
  formatter); CourseBar/RulerGauge + all visible `{x}%` sites
  migrated (25 files: pdf, ai, curriculum, motion, student, owner,
  quality, teacher, exams, institutional, plates, scan, library);
  aria speech keeps the Latin "%" token (screen-reader spoken token,
  not a visual-format defect).
  Evidence: r376 sweep `/teacher/dashboard` + `/teacher/grades`
  16 cells: P0 0 · P1 0, `percentOdd` class GONE (was 32 findings on
  these routes); check-meta 0 findings.
  Tests: glyph pins updated to the house spelling with identical
  numeric values (R305 su. 4 files, ResultsPage-timeline 2,
  TeacherPages band 1, materials-upload 2, r305a7-pdf 1,
  student-family-final 1, CoursesPage-summary 1, OwnerPages 1,
  QualityPages-rosters 3, e2e r319 4 specs incl. `.r319s-coursebar-pct`
  ['100٪','62٪'] + '53%'+'45%').
  Gates: `tsc -b` 0 · `eslint` 0 · full vitest (3,089; 11 glyph pins
  fixed post-pass, 85/85 affected files green) · build 0 ·
  bundle 860.3 KB PASS · tokens/design/zero-trace PASS ·
  stylelint-gate GREEN · copy-lint 0.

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
