# WP3 — /campus product seats (D03)

Head: (this commit) · on top of WP2 (aff508de).

## What changed

- `components/campus/SurfaceShowcase.tsx` + `styles/campus-surfaces.css`
  — the four product seats rendered LIVE from the platform's own
  primitives (ProgressBar, Pill) and tokens: the student dashboard
  (stats + today rows + ONE mastery fraction), the library (search +
  book rows with read fractions), the lecture player (watched-position
  track + checkpoint cards) and the mastery matrix (four concept
  fractions + the honest recommendation note). Every bar/label pair
  derives from ONE 0..1 fraction: the label is `formatPercent(f)`
  («78٪», house spelling, no space, Latin digits) and the bar is the
  same f × 100 — a number cannot contradict its bar by construction.
- `pages/campus/CampusPages.tsx` — the seats replace the flat mock
  panels inside the WP1 section structure (#campus-life /
  #campus-surfaces / #campus-roles).
- THE UNIT BUG AT THE SOURCE — `pages/PlatesPage.tsx` fed 0..1
  fractions to ProgressBar (whose contract is 0..100), which is exactly
  how the old renders shipped «0.7%» bars beside «78%» labels and
  «0.2%» beside «20%» (the register's D03 evidence, confirmed by VLM
  reads of the shipped webp files). Three seats fixed (72, pct, 91).
- The dead pipeline retired: `ProductFrame.tsx`, `data/product-media.ts`,
  `styles/landing/product-frame.css` and the eight
  `public/media/product/*.webp` captures deleted (r371/TD-04's own
  rule: never keep dead bytes on the public path); the media manifest's
  four product-capture entries retired with a note. The /__plates stage
  and the `src/assets/product` editorial seats (ai-tutor / exam-active
  / lecture-checkpoint — consumed by the landing) are untouched.
- `tests/unit/campus-surfaces.test.tsx` (4 pins): every fraction row's
  visible «n٪» equals its bar's aria-valuenow/100 and the formatter's
  output; the player knob's width IS the watched fraction; the seats
  render zero images; Latin digits only.

## Verification (measured, this tree)

- DOM probe @390 (built preview): all 8 fraction rows — «78٪»↔78%,
  «60٪»↔60%, «35٪»↔35%, «90٪»↔90%, «20٪»↔20%, «55٪»↔55%, «40٪»↔40%,
  «85٪»↔85% fill. Zero <img> on the page. Seat frames: largest internal
  gap 16px, padding 21px — no empty frame anywhere near the 120px
  acceptance line (the old panels were 390×243 mostly-blank images).
- VLM read of the full-page 390 screenshot: «All 8 percent labels have
  matching, roughly proportional bars — no mismatches found»; no
  overlaps or cut-off text. (The one «blank band» it saw was the
  landing's reveal grammar holding a below-fold band hidden until
  scroll — verified `data-reveal="in"` once scrolled; the sweep's
  scrollWalk exercises it.)
- r376 sweep /campus (14 cells): P0 0 · P1 0 · P2 0.
- Suite: 3066/3066 (3062 + 4 new).

## Gates

| gate | result |
|---|---|
| `npx tsc --noEmit` (src + tests) | clean |
| `npx vitest run` | 3066/3066 |
| `npx eslint src` | clean |
| `scripts/brand/zero-trace.sh` | PASS |
| `scripts/check-colors.sh --strict` | PASS |
| `scripts/check-raw-css.sh --strict` | PASS |
| `scripts/check-motion-tokens.sh` | PASS |
| `scripts/check-csp-hash.sh` | PASS |
| `scripts/check-bundle-size.mjs` | PASS (860.2 KB gz ≤ 878, entry 52.4, pdf 95.7) |
| `scripts/deadcode/check.sh` | 0 regressed · 1 improved (knip.unusedExportedTypes 215→212 — deleting ProductFrame's exports; baseline re-pin left to the lead: scripts/ is outside this lane's allowed paths) |
| r376 copy-lint | 386 files, 0 violations |
| r376 sweep (/campus) | 0 findings |
| stylelint | campus-surfaces.css 0 findings (tree = the pre-existing 1 error/75 warnings, unchanged from base) |

## Evidence

`docs/redesign/r378/web/evidence/wp3/{before,after}/` — /campus at 390
and 1920, scroll 25% and 50% (webp, ≈120KB total).

## Open

- `scripts/art/render-plates.mjs` still lists the four retired LADDER_IDS
  (scripts/ is outside this lane's paths) — if run, it will regenerate
  the four webp pairs as orphans. The lead should prune the list or the
  ids' product-media registry stays retired.
- ProgressBar's own readout spelling is Latin `%` with formatPct1 —
  unifying it with `formatPercent`'s «٪» is D10's one-formatter work
  (WP5), touching every role surface that shows a bar value.
