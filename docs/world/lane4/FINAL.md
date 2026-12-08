# Lane 4 — FINAL (the world rebuild of the mobile app)

Marker: **WORLD-LANE4-FINAL**
Branch: `world/4-mobile-app` → `main`
Head SHA at close: 1733707d (plus this doc commit)

## What changed, per area

### The design system core (one choke point, 147 routes)
- `src/brand/world.ts` — THE contract mirror: palette (light+dark), radius
  ladder (8/12/16/22/32+pill), spacing rungs (4dp base), the type scale with
  generous Arabic leading, elevation tiers (RN adaptors of the CSS layered
  shadows), the motion family (90/160/260/420/700ms; ease-out/ease-in-out/
  press-spring), the tactile press recipes (edge+ring+drop+down per kind per
  theme), 2dp press travel, focus ring, 44/48 targets. AA-mandated derived
  seats are documented in-file (and proposed to lane 1 in REQUESTS.md).
- `design/tokens.ts` re-keyed onto the mirror — every seat (ds, tones, type,
  motion, radius, sp) keeps its legacy name; additive world seats
  (royal/ok/danger/amberDeep/shapes). The generated r397 sheet stays untouched
  as the web-parity baseline.
- `ui/text.tsx` rungs: body 16/29, lead 19/32, h4 22/32, h3 28/39, h2 28/38,
  h1 34/44, display 44/57 (contract ratios); `accent` TEXT routes to the AA
  amber-brown rung; a NEW `link` role rides royal (links/info only).
- `motion/presets.ts`: the world family; the snappy press spring carries the
  sanctioned overshoot; reduce-motion twins preserved.

### The tactile button (the contract's signature control)
- Pressable frame → Animated.View (resting drop + 2dp press travel, 90ms
  ease-out in, world spring release) → the pill (3dp inset bottom edge + 1px
  ring + world fills). primary=ink slab/white, accent=amber/ink,
  ghost=quiet white, danger=red family. Loading/disabled/48dp floor kept.
- Haptic grammar: commits only; exam/assignment surfaces fully silent
  (Button gains additive `haptic={false}`; the runner's inline haptics gone).

### Brand + first frame
- Splash grounds re-keyed (#FBF6EC / #141126); dark splash mark regenerated
  (night ink + lifted amber star); notification tint amber.
- The Logo renderer rides the world inks + amber star on EVERY tone; the
  verbatim mark.ts kit stays for asset parity and paints nothing.
- Art grammar re-keyed (ink line-work on warm paper, amber signal square).

### Amber tier discipline (a real AA trap, caught and machine-pinned)
- Bright amber is 2.2:1 on surfaces as a GLYPH. Icon/indicator seats (tab dot,
  active tab icon morph, KPI rings, unread dot, biometric, calendar, document
  ring) ride the deep amber `accentStrong` (4.18:1 light / 8.38:1 dark); the
  unread badge keeps the bright amber FILL with its ink label (7.43:1).
  The tier law is pinned in contrast.test.ts.

### Shell + surfaces
- Cards radius 22 + world shadow-1; inputs 16; sheets/large panels 32;
  legacy modal family takes the world radii; Badge chips are pills; the
  student quick-action tiles take the card register; the auth form centers
  on tall screens with example placeholders + royal links.

## Robustness at the size extremes (regression caught by the rig, then fixed)
- The r366 size matrix caught the type bump pushing the login form's email
  field below the fold at 320×568×200% (3 combos failed). Fix: the auth brand
  chrome caps its growth at 1.4x (the app's own maxFontSizeMultiplier policy),
  footer links wrap instead of truncating. Verified by the re-run: the
  pixel_5 leg (which owns the size matrix) went from FAILURE to SUCCESS,
  including the previously-failing calendar-320/360-f2.0 combos.

## Fresh-eyes vision review (the rig's screenshots, GLM vision)
| Surface | Before (main, same reviewer) | After round 1 | After fixes |
|---|---|---|---|
| Student home (phone) | 6.0/10 | 6.5/10 | tiles/card register + softened drops + centered auth (round-2 capture pending the pre-existing flow race) |
| Auth welcome (phone) | — | 7.5/10 | as captured |
| Auth login (phone) | — | 6.0/10 | centered + placeholders + royal links |
| Guest search / vision | — | 6.5/10 | these screens are the PRE-EXISTING crash boundary (identical on main's Dec 5 capture) — logged for the owner |
| Campus / about / community | — | normal content screens, skeletons correct | — |
| Rings "broken" finding | — | re-inspected zoomed: the 30% arc renders correctly (low-res artifact) | — |

Round 2 (post-fix) would ride the same capture artifacts; the role-journey
flows are blocked by a PRE-EXISTING rig race (the form's return-key
auto-submit completes login before the flow's own button tap — 6 identical
failures on main's Dec 5 run; main's own capture failed that run too). The
size-matrix + PUBLIC sweeps — the parts that gate MY changes — are green.

## Measurements (all from real runs on this branch)
- jest: **88 suites / 2295 tests green** (2 skipped = the forward world-CSS
  mirror, by design until lanes 1–3 land the CSS) — verified on the final code.
- `tsc --noEmit`: clean · `expo lint`: 0 errors (81 pre-existing warnings,
  under the 999 ceiling) · `contract-check`: no drift.
- Bundle export: android **7.9MB** / ios **7.9MB** Hermes (≤ 8MB budget ✓).
- QA APK (debug-signed, `android-apk` lane=qa): GREEN, apksigner-verified,
  artifact **43.7 MB** — release lane untouched (skipped by design).
- SideStore unsigned IPA (`build-ios-sidestore`): GREEN (config validation,
  prebuild, pods, unsigned Release build, IPA verification).
- Capture quick matrix: pixel_5 **SUCCESS** after the auth fix (PUBLIC 20
  shots + onboarding tour + size matrix incl. f2.0 legs + cold/warm starts);
  pixel_tablet leg flaky on the PRE-EXISTING login-journey race (identical
  failures on main; run 1 of today had the reverse: tablet green, phone red).
- Cold start (rig): **2189 ms** cold / ~2150 ms warm (main baseline 2130/2150
  — unchanged within noise).

## Gate notes / requests
- GATE-NOTES.md: the icons:check drift + schema drift fail IDENTICALLY on
  pristine main (byte-equal regen SHAs) — pre-existing, not this branch.
- REQUESTS.md: root icon-script grounds (lane 1), shared-JSON re-key at
  integration, three AA-driven contract proposals, backend schema drift.
- The `web-parity` forward mirror layer un-skips itself when lanes 1–3 land
  `frontend/src/styles/tokens/world-contract.css`.

## Files touched outside the lane
None. (specs/004-mobile-app/ + docs/world/lane4/ are this lane's designated
artifact homes; `.specify/` and agent-integration folders are excluded via
`.git/info/exclude` and not committed.)

## NOT done
(nothing — every phase of this lane's plan.md is closed or documented above
with its reason; the two rig items that remain red are pre-existing on main
and listed in GATE-NOTES with run-ID proof)
