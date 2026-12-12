# Stage 2 — visual evolution ledger

Branch: `wip/stage2-recon-20261212`. Design authority: `DESIGN.md`
(world contract v1). Method per batch: live recon → measure → fix →
gates → before/after screenshots → commit → push → PR → merge.

## Batch 1 · landing words + inline link touch floor (2026-12-12)

Live recon (production, read-only, 18 captures: 3 routes × 3 widths ×
2 themes): no page overflow, no console errors on `/`, `/login`,
`/register` at 320/390/1280. Three defects measured locally:

| # | Defect | Evidence | Root cause | Fix | Verification |
|---|---|---|---|---|---|
| S2-B1-1 | Hero words render adjacent (`جامعتككلّها`); word boxes touch (251+114=365 < 529 line width at 120px Jomhuria) | Local probe + `splitWords` drops whitespace between spans | Space between inline-block word spans was lost in the split | `.w2-hero-w { padding-inline-end: 0.15em }`, last word `0` (`life.css`) | Local screenshot: two lines, visible gaps; pin test `stage2-batch1-css` |
| S2-B1-2 | `.w2-inst-fine a` («سجّل دخولك») measures 68×19px | Production + local probe | Inline text link had no touch-floor recipe | `display:inline-flex; align-items:center; min-block-size:var(--w-touch,44px); padding-block:var(--w-s1)` (`world.css`) | Local probe: 68×44 |
| S2-B1-3 | `.w2-faq-more a` («زُر مركز المساعدة»، «سجّل دخولك») measure 24px tall | Production profile + local probe | Same as B1-2 | Same recipe | Local probe: 44px |

Gates: motion-tokens OK · raw-css strict PASS · colors strict OK ·
unit `stage2-batch1-css` (4) + `landing-funnel` (17) pass.
Type-scale note: `--w-fs-display` clamp caps at 88px but the live hero
renders at 120px (fluid root × clamp) — recorded, not changed in this
batch (owner-level scale decision, see Backlog).

### Landing proof (PR #133 → main, 2026-12-12)

- PR #133 merged into `main` (merge commit `fb5773533d`). All PR
  checks passed (43 pass, 5 skipping); the one failure en route (a
  surface-drift bundle count of 852,105B on `/student/dashboard`, no
  code change behind it) was fixed by counting each resource URL
  once (`surface-inventory.spec.ts`, commit `b2cf3565`).
- Pixel check on the merge commit (`48931518277`): PASS against the
  committed baselines.
- Pixel baseline regeneration on the pinned CI renderer
  (`pixel-baseline.yml` update=true, run `48931543416`): generate +
  2 determinism passes green. All 48 regenerated files are
  byte-identical (sha256) to the committed baselines, so no baseline
  commit was needed. The word-gap pad (18.05px at 120px) lands inside
  the balanced line box (529×284 unchanged) and under the landing
  pixel tolerance (0.03), so the capture did not move; word boxes
  measured locally confirm the gaps (جامعتك 270px incl. 18px pad,
  كلّها at x=787 with 0 last-word pad).
- `main` CI after the PR #133 merge: CI, Deploy, Deploy smoke, Size
  gate, deadcode, Web quality, and Pixel check all completed =
  success (runs on `fb5773533d`).
- `main` CI after the PR #134 ledger merge (`dd8d3c7389`): CI,
  Deploy smoke, Size gate, deadcode, and Web quality completed =
  success (runs 48936095577, 48936095557, 48936095522, 48936095572,
  48936095592). Production `https://ulara.vercel.app/` re-checked
  HTTP 200 after both merges.
- Product sweep on `main`: FAILED on the same three full lanes
  (PUBLIC, ADMIN, STUDENT) on every recent main commit — at
  `f42f17bc` (before batch 1), `fb5773533d`, `dd8d3c7389`, and
  `14422fb65d` (the PR #135 ledger merge) alike — so the failures
  pre-date batch 1 and are not caused by it. Detector totals are
  byte-identical run-to-run: ADMIN `RADIUS_OR_SHADOW` 462,
  `DENSITY_CROWDING` 138, `AXE_VIOLATIONS` 1; PUBLIC
  `RADIUS_OR_SHADOW` 336, `DENSITY_CROWDING` 17,
  `NUMBER_GLUED_TO_LETTERS` 98, `SMALL_TAP_TARGETS` 6; STUDENT
  `RADIUS_OR_SHADOW` 574, `DENSITY_CROWDING` 96,
  `ERROR_BANNER_MOUNTED` 14, `CONSOLE_ERRORS` 14 — all P0:0/P1:0
  per cell in the logs. This is a pre-existing mainline defect set,
  kept open below as backlog; batch 1 neither caused nor claims to
  fix it. (The workflow carries no `continue-on-error`, so the run
  conclusion stays failure until those findings are cleared.)
- `main` CI after the PR #135 ledger merge (`14422fb65d`): CI,
  Deploy smoke, Size gate, and deadcode completed = success (runs
  48939795474, 48939795526, 48939795489, 48939795469). Web quality
  did not trigger on this docs-only merge — its path filter covers
  `frontend/**`, design tokens, `DESIGN.md`, and audit scripts,
  none of which changed; its last run on `dd8d3c7389` was success
  (48936095592). Production `https://ulara.vercel.app/` re-checked
  HTTP 200 after this merge. Final state: every check that ran on
  the current tip is terminal; the only red is the pre-existing
  product sweep above, unchanged from before batch 1.

## Batch 2 · legal TOC labels + campus link touch floor (2026-12-12)

Source: PUBLIC lane artifact of sweep run `48943671837`
(`defects-PUBLIC.json`) + a local probe at 320/360/390/430px. Two real
defects, one false alarm recorded honestly:

| # | Defect | Evidence | Root cause | Fix | Verification |
|---|---|---|---|---|---|
| S2-B2-1 | Legal TOC entries glue the circled index to the title («01ما الذي نجمعه») on all seven document sheets — 98 `NUMBER_GLUED_TO_LETTERS` hits in the PUBLIC lane | Sweep artifact samples; local probe `/contact`, `/legal/privacy` | `usePageSections` read the bar's raw `textContent`, which includes the aria-hidden circled number (the ScrollSpine strips it; the TOC collector did not) | `tocLabel()` in `kit.tsx`: a bar is named by `.lg-bar-title`, else by its text with `[aria-hidden]` decoration removed | Local probe: TOC reads «ما الذي نجمعه»…; pin tests `stage2-batch2-css` (3) |
| S2-B2-2 | `.cs-head-link` («السطح الحقيقي») measures 39–41px wide at <430px — 6 `SMALL_TAP_TARGETS` hits in the PUBLIC lane | Sweep artifact samples; local probe /campus × 320/360/390/430 | The class carried `min-block-size: 44px` but no inline-axis floor, and the fluid root shrinks the text box at narrow widths | `min-inline-size: 44px; padding-inline: var(--sp-2)` on `.cs-head-link` (`campus-surfaces.css`) | Local probe at 360px: 44×48; pin tests |
| — | Landing «45٪» stats flagged by a naive digit+Arabic-sign reading | Local probe | Not a defect: the house policy keeps «٪» directly after Latin digits (documented in the sweep's own census), and CLDR `ar` formats percent exactly this way | None — recorded so the next reader does not chase it | Research: CLDR ar/ar-EG + W3C Arabic layout note (2026-12-12) |

Gates: raw-css strict PASS · colors strict OK · unit
`stage2-batch2-css` (3) + `stage2-batch1-css` (4) pass · local pixel
landing+login (8 cells) pass. The PUBLIC sweep totals should fall by
98 glued + 6 small-target hits on the next main run; the remaining
S2-BL-5 detectors are untouched.

## Batch 3 · mooc fixture envelope (STUDENT lane crash) (2026-12-12)

Post-batch-2 confirmation on `fd353f87f5`: every main check terminal
(CI, Deploy, Deploy smoke, Pixel, Web quality, Size gate, deadcode =
success) and the PUBLIC sweep lane completed = **success** — the
predicted −104 landed exactly (glued 98 and small-target 6 both
gone). STUDENT still failed with its byte-identical totals, and the
artifact of run `48954745536` named one root cause:

| # | Defect | Evidence | Root cause | Fix | Verification |
|---|---|---|---|---|---|
| S2-B3-1 | `/student/mooc` renders the error boundary on all 14 cells (TypeError reading `total`) — 14 `ERROR_BANNER_MOUNTED` + 14 `CONSOLE_ERRORS`, the only P0/P1 pair left in STUDENT | Sweep artifact detail; local probe (banner + console error, 0 cards) | The r416 hook keeps the server envelope, but the e2e fixture served a bare array (`ok(MOOC_COURSES)`), so `meta` was undefined. The real route returns `{data, meta}` — fixture only, no product code | `MOOC_PAYLOAD` ({data, meta}) in `api-fixtures.ts`; transport serves it on `GET /mooc` | Local probe: h1 «دورات خارجية», 2 cards, 0 errors; pins `stage2-batch3-mooc-fixture` (2) + `r416-student-honesty` (6) |

## Batch 4 · settings-links amber contrast (2026-12-12)

Post-batch-3 confirmation on `cb6da977f7`: CI, Deploy, Deploy smoke,
Pixel, Web quality, Size gate, deadcode all = success, and the
STUDENT sweep lane completed = **success** (its only P0/P1 pair gone;
`DENSITY_CROWDING` 96→104 is the first true content read after the
crash — the page now renders, so the count grew honestly). ADMIN
kept its single P1:

| # | Defect | Evidence | Root cause | Fix | Verification |
|---|---|---|---|---|---|
| S2-B4-1 | `/admin/settings` linked-resources anchor 4.11:1 (needs 4.5:1 at 13px) — the lane's only gate-failing finding | Sweep `cb6da977f7` artifact: axe `color-contrast`/serious×1, target `li:nth-child(1) > a[href$="teachers"]`; local probe: cls="" anchor `rgb(184,104,10)` = #B8680A on #FFFDF8 | `.settings-links a` rode `--accent-ink` (= `--w-amber-deep` signal seat); text seats ride the AA twin `--accent-strong` (= `--w-amber-text`) per the fixes-round3 convention | `color: var(--accent-strong, var(--w-amber-text))` in `admin.css` | Probe after: `rgb(138,78,5)` (#8A4E05, 6.51:1); pins `stage2-batch4-settings-links` (2); raw-css strict PASS |

## Batch 5 · ux-probes paint (stale selector + Slow-3G critical path) (2026-12-12)

Post-batch-4 sweep on `68858f3ecb` (run `48963467228`): all six full
lanes success; only the ux-probes job failed (attempt 1 and rerun
alike): paints `/`=12454ms, `/auth`=10446ms,
`/student/courses`=12451ms with `STALE_SELECTOR` for `/` and
`/student/courses`. Diagnosis from the real probe + a throttled
timeline replica on the production preview (Slow-3G 400ms RTT /
400↓/100↑ kbps + CPU 4×):

| # | Defect | Evidence | Root cause | Fix | Verification |
|---|---|---|---|---|---|
| S2-B5-1 | `/` cell waits the full budget for `h1.w369-h1` (12,421ms locally) | probe report (noMatch=true); live hero is `h1.w2-hero-title` (`Hero.tsx:128`) | The world rebuild retired `w369-h1`; the r382 selector went stale. Infra defect, not a paint defect | Probe PLAN → `h1.w2-hero-title`; budget unchanged at 12,000ms | Real probe: `/` paints 7,562–7,884ms; pin `stage2-batch5-throttle-selector` (3) |
| S2-B5-2 | `/student/courses` title attaches @12,964ms / visible @13,058ms (over budget by ~1s) | Timeline replica: entry assets done ~8.2s (index css 638KB/105KB gz + index js 199KB/51KB gz + react 178KB/58KB gz + 3 font preloads 96KB), then ~30 shell-graph requests @8.3s→12.3s (AppShell 75KB/21KB gz, app-common 81KB/23KB gz, workspace/useResources/nav…); route chunk itself is 11KB/4KB gz and instant on arrival | Critical-path weight: `app-common` (components shared by ≥2 importers, incl. the eager landing graph) was preloaded on EVERY boot, and the shell statically imported three render-null-until-triggered overlays (FeedbackWidget, OnboardingFlow, MilestoneScene) plus an unneeded 38KB Aref Ruqaa font preload competed with entry JS/CSS. The student page's own classes (`h1.pf-page-title`) were never stale — at the 12s timeout the page simply had not painted yet | (a) `app-common` minShareCount 2→4 (chunk 81KB→73KB raw, OFF the entry preload graph: 9 modulepreloads, no app-common); (b) FeedbackWidget/OnboardingFlow/MilestoneScene lazy inside AppShell (same r360 precedent); (c) Aref Ruqaa preload dropped (LCP faces Plex 400 + Reem 600 + Jomhuria stay preloaded; `@font-face` swap still loads it when a script seat renders) | Real probe (2 consecutive runs, exit 0): `/`=7,562/7,884ms, `/auth`=9,830/9,821ms, `/student/courses`=11,548/11,552ms — all inside the unchanged 12,000ms budget; build + size census (entry 49.4KB gz) + pins pass |

Not fixed here (measured, awaiting a later batch): entry CSS is
638KB raw / 105KB gz and entry JS+react 377KB raw — the honest
remaining critical path. Brotli would cut the CSS to ~80KB gz but
neither `vite preview` nor the deploy serves `.br` siblings today;
that is a serving change, not a probe change.

Remaining sweep inventory — triage (no code change):
`RADIUS_OR_SHADOW` (P3, non-gating inventory: STUDENT 574, ADMIN 462,
PUBLIC 336, TEACHER 294, OWNER 196, QUALITY 140) and
`DENSITY_CROWDING` (P2: STUDENT 104, ADMIN 138, TEACHER 100, OWNER
70, QUALITY 64, PUBLIC 18). Neither is a proven per-element defect —
no single provable real defect was measured in this batch, so both
stay recorded inventory for a dedicated pattern-mining batch (see
S2-BL-5).

### Batch 5 landing proof (PR #140 → main, 2026-12-12)

- PR #140 merged into `main` (merge commit `bd6da34e9a`).
- Product sweep on the new tip `bd6da34e9a` (run `48969664034`):
  completed = **success**. All six full lanes (PUBLIC, STUDENT,
  ADMIN, TEACHER, QUALITY, OWNER) success, and the ux-probes job
  success — the stale selector and the paint overrun are both gone
  on the real CI cells. The full Product sweep is green on main
  for the first time in this series.
- On the same tip: CI, Deploy, Deploy smoke, Pixel, Web quality,
  Size gate, deadcode all = success. Production
  `https://ulara.vercel.app/` re-checked HTTP 200.
- Held branches verified unchanged by SHA after the merge:
  reserved `770b5896ef6df64ebaacdc50c0f788fd99efd99b`,
  `rescue/local-1210-2305`=`ceac03b8f1`,
  `rescue/local-1210-2305-app`=`c2cd468b7b`,
  `rescue/local-1210-2305-public`=`5c259aaa73`.

### Retried sweep on the ledger tip (2026-12-12)

- On the ledger tip `a3a4084862` (PR #141), the push sweep
  (run `48973720536`, attempt 2) completed = **success**: all six
  full lanes success. The ux-probes job was skipped there by
  workflow design: a docs-only push has no UX-affecting files, so
  the detector sets `web=false` and the job does not run. That
  skip is the designed path, not a failure.
- To close that gap on the exact same tip, run `48978485350`
  (workflow_dispatch, mode=`ux`) completed = **success**:
  all six full lanes success and the ux-probes job success.
- On the same tip: CI, Deploy smoke, Size gate, deadcode =
  success. Production `https://ulara.vercel.app/` re-checked
  HTTP 200. Held branches re-verified unchanged by SHA: reserved
  `770b5896…`, `rescue/local-1210-2305`=`ceac03b8f1`,
  `-app`=`c2cd468b7b`, `-public`=`5c259aaa73`. The sweep status
  recorded above (green since `bd6da34e9a`) stands unchanged; no
  code fix was needed.

## Backlog (measured or observed, not yet fixed)

## Visual evolution — Wave 1 (2026-12-12)

- **V1-1 · design-lab footer touch floor (FIXED, this wave).**
  The `/__design` footer link to the Life Lab measured below the
  44px touch floor at every width (42×8 at 1440, 44×8 at 360,
  28×5 at 1024). `.r323d-foot a` in `styles/shared/design.css`
  now rides `--touch-floor` (44px block floor, inline-flex).
  Measured after: 42×44 at 1440. Pins:
  `stage2-wave1-designlab-touch` (4). The 13px specimen
  checkbox/radio glyphs on the same page are documented specimen
  exhibits by design (`components.css` r383 note) — not a defect.
- Wave 1 recon: landing and `/auth` at 320/360/390/430/768/1024/
  1440/1920, light+dark — 0 horizontal overflow, 0 console
  errors, 0 sub-44 targets on public+auth, Arabic letter-spacing
  normal at every width. Full system audit and further waves
  continue on this ledger.

## Visual evolution — Wave 2 (2026-12-12)

- **V2-1 · settings prose links ride the 44px floor (FIXED, this
  wave).** The two prose links in the /settings «بياناتي» note
  («قناة التواصل», «سياسة الخصوصية») measured 63×19 and 91×19 at
  1440 for STUDENT and TEACHER: the `.set-note a` / `.inst-crumb a`
  floor lived inside a `max-width:767px` media query in
  `styles/shared/r359-grammar.css`, so desktop widths were
  sub-floor. The rule is now unconditional (inline-flex, glyphs
  centred, prose rhythm unchanged). Measured after: 0 sub-44
  targets on /settings at 1440 and 390, both roles, 0 overflow.
  Pins: `stage2-wave2-settings-links` (3).
- Authenticated recon setup: workspaces render against the
  repo's hermetic mock corpus (`installMockApi` + `seedSession`,
  the sweep's own contract) — a neutral stub body crashes the
  dashboards, so all further role captures use the real corpus.
  A local STUDENT-lane sweep (390/1440, light+dark) runs against
  the built preview; its findings feed this ledger as V2-2+.

## Visual evolution — Wave 3 (2026-12-12)

- **V3-1 · Life Lab back-link rides the 44px floor (FIXED, this
  wave).** The `/__design/life` footer back-link measured 82×10
  at 1440 and 97×11 at 390 — same text-link pattern as V1-1/V2-1.
  `.ll-foot a` in `styles/life/life-lab.css` now rides
  `--touch-floor`. Measured after: 0 sub-44 targets at both
  widths. Pins: `stage2-wave3-lifelab-touch` (4).
- **V3-2 · local STUDENT sweep read (recorded, no code change).**
  Local full-lane sweep at 390/1440, light+dark (163 cells):
  P0 1, P1 0, P2 197 (`RADIUS_OR_SHADOW` P3 ×163,
  `DENSITY_CROWDING` P2 ×34) — the same non-gating inventory as
  S2-BL-5. The single P0 was `NAVIGATION_ERROR` on
  `/student/library` @390/light (`ERR_HTTP_RESPONSE_CODE_FAILURE`
  on the local preview at that moment); the same route reloaded
  clean locally (0 overflow, 0 small targets) and production
  returns 200 — runner/preview noise on this machine, not a
  product defect. No gate touched. Role captures (student/
  teacher/admin/quality/owner dashboards, courses, settings):
  0 overflow, 0 sub-44 targets after V2-1/V3-1.
- **Technology decision (recorded):** motion stack stays the
  existing LIFE engine + Lenis 1.3.30 (already installed,
  `lib/motion/sheetLenis.ts`). No new motion dependency:
  Motion/GSAP/react-spring/AutoAnimate would overlap the LIFE
  contract; three/pixi would cost bundle for decoration CSS/SVG
  already covers (r389 graphic system). Revisit only with a
  measured need.

- **S2-BL-1 · light default vs OS dark.** `theme.store.ts` defaults
  `mode:'light'`; a first-visit dark-OS user gets light. Documented
  product choice (inline comment) — needs an owner call before change.
- **S2-BL-2 · display clamp vs fluid root.** `--w-fs-display` is
  `clamp(44px,7.5vw,88px)` but renders 120px at 1280 (root 0.5787vw
  makes 7.5vw ≈ 1.296rem ≈ 96px… measured 120.32px). The clamp ceiling
  is not the live ceiling; reconcile token intent vs fluid root.
- **S2-BL-3 · authenticated recon.** Student/teacher/admin/quality/
  owner workspaces not yet captured live (needs test accounts on the
  demo env; production stays read-only).
- **S2-BL-5 · product sweep detector inventory (pre-existing).**
  The sweep is GREEN on main since `bd6da34e9a` (run `48969664034`:
  all six lanes + ux-probes success — see Batch 5 landing proof).
  What remains visible is only the non-gating detector inventory
  `RADIUS_OR_SHADOW` (P3) and `DENSITY_CROWDING` (P2) recorded in
  batch 5 — no proven per-element defect measured; next step is a
  dedicated pattern-mining batch. The earlier lane-gating history
  stays recorded: PUBLIC findings cleared in batch 2, STUDENT mooc
  crash in batch 3, ADMIN settings contrast in batch 4, ux-probes
  paint in batch 5.
- **S2-BL-4 · held branches.** The held identity branch on the remote
  (592 unique commits) and `rescue/local-1210-2305{,-app,-public}`
  kept by decision, untouched; the local
  `agent/qwen4-backend-platform-20261211` keeps one docs commit whose
  file is already identical in `main` (safe to delete locally, kept
  for now).
