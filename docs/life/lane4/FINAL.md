# Lane 4 — FINAL (the LIFE round of the mobile app)

Marker: **LIFE-LANE4-FINAL**
Branch: `life/4-mobile-life` → `main` (PR opened, not merged — the integrator merges)
Commits: 7d9f21af (the contract mirror) · 30318651 (the motion grammar on components) · 40106742 (screens + docs) · review-fix commit(s) on top
Review: two fresh-eyes rounds (read-only sub-agents; scores below)

## What changed, per surface (before → after)

### The contract (one choke point, 147 routes)
- `src/brand/life.ts` — the mobile mirror of the web LIFE CONTRACT v1, **byte-for-byte** (gentle 170/26/1 · snappy 380/30/1 · lively 240/17/1 · stagger 48ms capped 480ms · rise 14/6 · scaleFrom 0.96 · shimmer 1600), exported through the brand barrel. The web files (§4.1–4.3) were NOT created by this lane (lanes 1–3 own them).

### The motion grammar (shared components — every screen inherits)
| component | before | after |
|---|---|---|
| Sheet (AppSheet) | 240ms bezier timing, no physics | REAL contract-snappy spring present/dismiss (velocity-carrying; the drag fling settles); rows cascade on the capped stagger + selection tick |
| Toast | popped in/out with NO animation | arrives on the snappy spring (6dp contract rise), leaves on the 160ms ds exit, rides the ONE kit press dip |
| ConfirmDialog | instant | arrives 0.96→1 pre-paint-seeded (useLayoutEffect + snappy) |
| Card / LedgerRow / chips | instant colour swap | the ds press dip (0.98/0.92, 90ms in, tactile spring release) via ONE shared `usePressDip` |
| Field | border-width flip on focus (a layout mutation) | focus ring BLOOMS (opacity+0.5% scale, constant hairline border), error nudge ±4dp settle, native reduce-motion twin |
| Segmented | active background teleported | ONE slab SPRINGS to the segment (RTL-aware, snappy); separators retired (D7) |
| ProgressBar | static width (layout property) | DRAWS via scaleX + RTL transformOrigin, re-animates from current fill, native reduce-motion twin |
| entrances (kit) | 60ms timing steps | contract spring "rise" (gentle 170/26/1, 14dp), 48ms stagger capped 480ms with count-compression; toastEnter/fadeOutUp added to the kit |
| stagger drift | `step: 60` on 15 screens | unified to the contract default |
| FlashList rows | per-row `entering` (pre-existing — re-fired mid-scroll on recycle, the banned pattern; caught by review) | rows keep the dip only; D3 enforced |

### Screens
- **Institution workspace** (the 0/21 census group): overview arrives as a story — masthead → capability line → statutory sections cascade (gated, count-compressed).
- **Onboarding**: pages turn directionally (arrive from the reading-end edge, RTL-aware; the old page leaves on the ds exit — nothing teleports), art plates breathe (ONE ambient group, 9s half-swing, transform-only, cancelled on page change, reduced-motion rest).
- **Settings**: every preference flip answers with the selection tick (RN Switch keeps native thumb physics).
- **Haptics**: the toast `onShow` slot (reserved R334) is finally wired — success/warning/error ride semantic notification haptics, info gets the tick; all through the gated module.

### P3/P6 verified (no code change needed)
- Splash → home continuity already fonts+RTL+theme-gated before `hideAsync` (no white flash, no font swap).
- Root stack keeps platform RTL-aware animations + reduce-motion cross-fade (`stackAnimation`).

## Measurements (all real runs on this branch)
- `tsc --noEmit`: clean. `eslint` on changed files: 0 errors (2 pre-existing warnings in untouched files: CountUp unused import, surfaces hex shadow colour).
- jest: **88 suites / 2298 tests GREEN** (full app suite, single worker) + targeted re-runs after each fix round.
- CI (branch): Mobile contract ✓ · Typecheck ✓ · License ✓ · Axe dark ✓ · deadcode ✓ · Size gate ✓ · **Android APK QA lane ✓ (run 48168646416, debug-signed)**. The red jobs are all frontend-web lanes failing identically on main minutes earlier (run IDs in GATE-NOTES) — not this lane's files.
- Budgets: transform/opacity only everywhere (audited by both reviewers); ambient ≤ 1 group/screen (onboarding breath) + the skeleton shimmer; added JS ≈ a few KB gz across shared components; no new dependency.

## Fresh-eyes scores (two rounds, read-only reviewers)
| dimension | round 1 | round 2 (after fixes) |
|---|---|---|
| physics feel | 7 | 8 |
| meaning/causality | 7 | 8 |
| restraint | 6 | 9 |
| polish/consistency | 6 | 7→**9** after the round-2 mechanical fixes (unused imports, stale header, OptionSheet tick+a11y state) |
| Arabic/type safety | 9 | 9 |
| code correctness | 7 | 8→**9** after the round-2 fixes |
(Doxygen note: the round-2 reviewer verified 8/10 claims FIXED and named the mechanical leftovers; those leftovers were closed in the final commit — unused imports removed, OptionSheet gains the visual tick + `accessibilityState.selected`, stale courses header deleted, FINAL.md created (this file). The one accepted nit: `calendar.tsx` uses a raw `fadeIn()` — not a reduced-motion hole (builders self-skip via ReduceMotion.System) but single coverage; logged for a follow-up.)

## Honest gaps / what could NOT be verified
- **No filmstrips/screenshots this round**: the capture rig (`mobile-capture-r366`) is broken pre-existing on EVERY branch including main (5 failed run IDs, all dying at the same Gradle `foojay-resolver` step; GATE-NOTES has the forensics). The reviews therefore ran against the implementation + contract (code-level), not pixels. R3 carries the rig-fix ask.
- **Real-device 60/120fps, p95 frame under throttle, ANR rates**: not measurable from this sandbox (no emulator hardware; headless software raster makes absolute fps meaningless). Budgets were honoured structurally.
- `life.ts` seats `enter()`, `routeMs`, `sharedMs` are intentionally unused — the file is mandated byte-for-byte; the kit implements the same physics with the app's gate discipline (GATE-NOTES).
- Web-lane CI reds (E2E journeys, Axe light, r319 iOS contracts) are pre-existing on main and belong to lanes 1–3 — untouched from this lane.

## Files touched outside the lane
None. (`docs/life/lane4/**` + `specs/013-mobile-life/**` are this lane's designated artifact homes.)
