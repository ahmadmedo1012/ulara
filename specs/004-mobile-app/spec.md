# Spec 004 — Mobile App World Rebuild (Lane 4)

## Why
The owner rejected the current app look. Lane 4 owns `apps/mobile/**` (UI, brand,
motion, tests) plus its mobile build workflows. The four lanes share ONE design
contract (§3 of the brief) so the pieces fit when the owner merges.

## What Changes — User Stories

### Story 1 — the world contract paints the app
As a student using the Android/iOS app, I see the world identity everywhere:
warm paper, deep ink, one amber signal, generous Arabic type, tactile buttons
with a physical press, calm motion on one easing family — light and dark,
at 100% and 200% text scale.

#### Acceptance Criteria
1. `apps/mobile/src/brand/world.ts` mirrors the contract byte-for-byte
   (names + values, RN units) and the theme reads from it.
2. Every text seat the UI paints clears AA (≥4.5:1) on its ground in both
   themes — machine-pinned in `src/design/contrast.test.ts`.
3. The radius ladder is 8/12/16/22/32+pill: cards 22, inputs 16, sheets 32,
   buttons/chips pill.
4. Amber is a fill (ink label); never small amber text on paper; royal blue
   is links/info only.
5. Type: body 16/29, lead 19/32, h4 22/32, h3 28/39, h2 28/38, h1 34/44,
   display 44/57; leading floors survive fontScale 1→2.
6. Motion: 90/160/260/420/700ms on the ease-out family; the spring curve is
   press-release only; reduce-motion collapses to instant equivalents.

### Story 2 — tactile controls
As any user, every button/chip/card/row gives immediate (≤100ms) physical
feedback: the button travels 2dp down with a spring release, keeps its
edge and shadow recipe in all states (resting/pressed/loading/disabled).

#### Acceptance Criteria
1. Button: resting drop + 3dp inset bottom edge + 1px ring; 48dp control
   height (44dp floor); loading/disabled states never double-submit.
2. Haptics on commits only, none on exam/assignment surfaces (existing
   haptic grammar module).

### Story 3 — brand continuity at first frame
Cold start shows the native splash on the world paper/night with the amber
star mark; the app icon and notification tint follow the world identity.

#### Acceptance Criteria
1. Splash grounds re-keyed (#FBF6EC / #141126); dark splash mark regenerated
   with the lifted amber star.
2. Notification tint = amber.

### Story 4 — the rig proves it
The GitHub Actions capture rig renders the re-keyed app on real emulators
(phone/tablet, light/dark, font 1.0/2.0, portrait/landscape, all roles) and
the QA APK + SideStore IPA pipelines stay green on the branch.

#### Acceptance Criteria
1. `android-apk.yml` (qa lane) + `mobile-capture-r366.yml` (quick matrix)
   + `build-ios-sidestore.yml` dispatched on `world/4-mobile-app` only.
2. jest 88 suites + tsc + lint + contract-check green at every push.
3. Evidence reviewed with a fresh-eyes vision pass ≥9/10 per surface group.

## Out of Scope
- Backend/API/Prisma (`backend/**`, `api/**`, `apps/mobile/src/api/**`).
- Release lane: signing, EAS, tags `latest`/`sidestore-latest`, releases.
- Web frontend files (lanes 1–3).
- The shared `design-tokens.json` (lane 1 re-keys at integration).

## Constraints
- Never break auth/session/offline-queue behavior; render net stays green.
- `mark.ts` stays the verbatim cross-platform copy (tokens:check parity) —
  the RENDERER rides the world palette instead.
- The generated tokens sheet stays as the web-parity baseline.
- No other site's assets; original flat-shape art only.
