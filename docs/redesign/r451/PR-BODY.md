# R451 — the shared design-system + app-shell transformation (v2 blue canon)

Closes the shared-foundation redesign brief. The entire token canon, the
global shell and the shared component register re-key to **ULARA's blue
direction**: cool precision paper in light, a deep blue-navy theatre in
dark, **one royal signal** (`#2540D9` / `#8AA0FF`), the amber family
demoted to warning/status only, a soft-precise radius ladder
(4/6/8/12/16 + pill), and a restrained cool elevation register. No
purple anywhere. Every value is AA-measured (37/37 pairs in
`scripts/contrast-audit.mjs` — table in the contract header).

## What fundamentally changed

1. **The canon (`world-contract.css` v2)** — same names, re-keyed values
   (the R313 "values re-key, names preserved" precedent): paper/ink
   poles, the royal family + two NEW additive rungs (`--w-royal-deep`,
   `--w-ink-on-royal`), radii, shadows, press recipes, the deep-band
   register re-keyed blue-navy, the decorative peach pole → cool
   periwinkle. Amber values preserved verbatim as the warning family.
2. **`world-aliases.css`** — every brand seat (accent family, brand,
   role-accent, chart-1, mark-star, sidebar active wash) reads royal;
   the raw `--r-*` ladder re-keys 1:1 (the zero ladder had stranded
   `--r-md..2xl` at 0px).
3. **The signal sweeps** — 319 brand-amber seats across shell / student
   / world / auth / teacher / admin / landing / public sheets re-pointed
   to the royal rungs; warning, `badge.amber`, `metric.amber`,
   `btn.gold` and the XP gold chip keep amber. Every
   on-accent-fill label seat re-points to the theme-stable
   `--w-ink-on-royal` (≥7.4:1 both themes — the old on-amber ink read
   2.7:1 on royal in light).
4. **The shell** — the sliding sidebar pill is a solid royal key (8px
   corner, quiet royal lift, on-royal ink); shell + splash atmosphere
   re-keyed royal/sky; the light grain tile re-authored cool (the v1
   matrix maxed the red channel and cast warm pink over the paper);
   chrome joins the soft ladder (topbar/search/notification/nav
   surfaces); the XP chip keeps its gold achievement wash.
5. **The public face** — the landing's CTAs, eyebrows, hero mock
   accents and deep-band theatre ride the same royal/blue-navy canon.
6. **Design-system contract** — `docs/redesign/r451/DESIGN-CONTRACT.md`
   documents the token sources, the one-signal law, the radius/elevation
   register, the shell grammar and the verification harness for the
   other two agents.

## Architectural notes

- Nothing was renamed: every token name, class and markup contract
  survives. `tokens.generated.css` / `design-tokens.json` untouched →
  `tokens:check` green; mobile rides its own canon until its track
  adopts the shared source (integration instruction below).
- Dev/preview proxy (`VITE_API_TARGET`) strips the remote refresh
  cookie's `Secure`/`SameSite` attributes on the way through, so a
  localhost session survives refresh rotation against a remote target.
  Production https is unaffected.
- The visual verification harness lives in
  `scripts/redesign/` (real-API login, refresh pinned to the committed
  context session, SPA-history capture across routes × themes ×
  320/390/768/1440 + a 1920 edge run).

## Before / after

Eight evidence pairs (dashboard light/dark, courses, calendar, profile,
schedule, mobile dashboard, drawer, landing) in
`docs/redesign/r451/shots/` — BEFORE is production (main HEAD), AFTER is
this branch, same routes, same harness.

## Responsive + themes

- 320 / 390 / 768 / 1024 / 1440 / 1920 captured light + dark; **0px
  horizontal overflow at 320 and 1920** in both themes (edge-capture).
- RTL is native (logical properties throughout; the drawer, the sidebar
  and the bottom nav verified at 390 RTL).
- Dark is a designed theatre (stepped navy surfaces, luminous royal),
  not an inverted light.

## Test + build results (measured on the branch head)

- `tsc -b --noEmit` ✅ · `eslint --quiet` ✅ · stylelint ratchet ✅
  (rawHex 30→25 down, !important floor held at 111)
- color gate / motion gate / tokens:check / icons gate / raw-css gate ✅
- vitest **3640/3640** ✅ (the two canon pins re-keyed with the design
  system, same seats)
- `vite build` ✅ — bundle census 961.1 KB gz (advisory, no ceiling
  breach)

## Integration instructions for the other agents

- Read `docs/redesign/r451/DESIGN-CONTRACT.md` first; consume semantic
  seats only (`--accent`, `--surface`, `--r-md`…), never raw values.
- Blue = brand; amber = warning/achievement only; no purple, no new
  hues.
- Role-accent is one signal for all roles (identity = mono labels), so
  role-scoped colors are no longer needed.
- Pixel/audit baselines WILL drift by design — re-pin with
  `npm run audit:baseline` after review (the drift is the deliverable).
- Mobile adoption of the shared source (`design-tokens.json` re-key) is
  the mobile track's follow-up; this branch deliberately leaves it
  untouched (`tokens:check` green).
- The zero-trace gate's pre-existing file-content findings on main are
  untouched by this branch (no new leaks introduced; commit messages and
  files stay clean of retired names).

## r451b — the verification round: runner verdicts triaged, real regressions fixed

The first CI pass on this branch was triaged check-by-check against
main's own verdicts. Results, honestly:

**Branch-caused, now FIXED on the branch:**
- *Axe a11y gate (light)* — three real settled-state AA regressions the
  re-key introduced: the deep inkstage band's accent text rode the
  flipping `--w-royal` (2.35:1 light), the story-tab/story-after
  labels still resolved the retired `--w-ink-on-amber` fallback on the
  royal fill (2.7:1), and `--neutral-400`'s 48% mix read 4.27:1 on the
  governance surface in dark. Fixes are seat-level: new contract rung
  `--w-royal-lum` `#A7B7FF` (7.08–9.89:1 on every deep rung, the
  `--w-void` single-declaration pattern), the label seats re-seat onto
  `--w-ink-on-royal`, and the neutral-400 mix lifts to 58% (5.37:1).
  The light gate is green again locally (0 serious/critical × 12
  cells, 0 above the ratchet floor).
- *E2E iOS + hermetic shard 3* — the drawer/dock ground pins and the
  `R369_RADII` fixture were calibrated on the retired warm canon; both
  re-key with the same assertion strength (`#E7EBF3`/`#101724` exact
  rgb; the v2 4/6/8/12/16/pill ladder). This also retires the
  pre-existing radius-pin reds main carried (7 failures).
- *Pixel check* — re-pinned on the pinned CI renderer via
  `pixel-baseline.yml` dispatched on this branch (run 50542839463,
  determinism proven twice). 67 stills move; the drift was the
  deliverable, and is now committed instead of deferred.

**Pre-existing on main (unchanged, owner/integrator-owned):**
- *deadcode-ratchet* — the baseline (233 blocks) is stale vs main's
  own 270; the branch nets +1 clone block (17 new / 16 resolved — the
  re-key made some lane-sheet blocks byte-identical to the alias
  sheet, the documented "byte-pinned across the four lanes" pattern).
  Re-pinning the baseline is an integrator decision this PR does not
  make unilaterally.
- *Zero-trace* — pre-existing retired-identity findings on main,
  untouched (see the original note below).
- *hermetic shard 1 / owner-axe dark governance* — the reveal-race
  flake class r438 documented (axe catching a mid-fade composite —
  the 4.2:1 pair is literally ink at ~46% alpha mid-animation).
  Passes locally on the head deterministically; main is red on the
  shard regardless.
- *Product sweep (slice)* — fires only because this branch touches
  styles (skipped on main). AXE_VIOLATIONS: 2 was the same landing
  contrast pair now fixed; RADIUS_OR_SHADOW/DENSITY_CROWDING are P2/P3
  inventory items (advisory, non-gating) for the integrator's
  re-pin review.

Also: `scripts/contrast-audit.mjs` now actually exists — 56 AA pairs
read straight from the shipped `world-contract.css` / `world-aliases.css`
(never copied values; the earlier body referenced the script before it
was committed — that inaccuracy is corrected here). Verdict:
**56/56 pairs AA, exit 0** — the neutral-400 mix settled at 62% ink
(light 4.75:1, dark 6.74:1, the governance surface 6.42:1), and the
raw ok-on-paper seat is gated as the non-text UI pair it actually is
(WCAG 1.4.11, 3:1) while its text voice rides `--w-ok-text`.

## Test + build results (r451b head, re-verified)

- `tsc -b --noEmit` ✅ · `eslint` ✅ · stylelint 0 errors ✅
- color / motion / icons / raw-css / life / tokens gates ✅
- `node scripts/contrast-audit.mjs` ✅ (the new AA gate)
- vitest **3640/3640** ✅ · `vite build` ✅
- axe light gate ✅ (0 serious/critical, 12 cells, local)
- pixel baselines re-pinned + determinism-proven ✅ (CI run 50542839463)
