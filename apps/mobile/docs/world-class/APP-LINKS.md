# APP-LINKS.md — App Links / Universal Links readiness (A6-07)

**Status**: readiness documented · host wiring is an OWNER-ONLY item (see
`specs/002-app-world-class/OWNER-ONLY.md` — it needs DNS + host-server access).

## What the app already does

- The app registers the `ulara` **custom scheme** (`app.config.ts` →
  `scheme: "ulara"`). Every route in the 134-route tree is deep-linkable as
  `ulara://<route-path>` — the rig's sweep drives the full matrix
  (`capture-deeplinks.sh`, 138-entry route lists incl. the OFFLINE leg).
- The deep-link paths mirror the web's routes 1:1 (the web-mirroring law):
  `/student/dashboard`, `/auth/login`, `/colleges/leaderboard`, …

## What is ready on the device side

- **Android App Links (assetlinks.json)**: the Android package is
  `ly.ulara.app`. The statement file must be published at
  `https://ly.ulara.app/.well-known/assetlinks.json` with the app's
  signing certificate SHA-256 (the release key's fingerprint — owner item,
  it rotates with the signing identity). The `intentFilter` block
  (`android.intent.action.VIEW`, `https` + `app links` autoVerify on the
  `ly.ulara.app` host) rides the next prebuild once the owner opts in —
  the code change is one `intentFilters` entry in `app.config.ts`.
- **iOS Universal Links (apple-app-site-association)**: the team ID +
  bundle id `ly.ulara.app` go into
  `https://ly.ulara.app/.well-known/apple-app-site-association`
  (`applinks` service, paths `*` — the route tree mirrors the web). The
  Associated Domains entitlement (`applinks:ly.ulara.app`) rides the
  signing-capable build lane.

## Why not wired now

1. The verification hosts must serve the statement files over HTTPS with
   the REAL signing fingerprints — that is signing-identity + DNS work the
   owner owns (A6-07's "host config noted as owner item").
2. The SideStore/IPA lane is unsigned — an Associated Domains entitlement
   on an unsigned build is meaningless.
3. Nothing in the app blocks the future wiring: the deep-link handler is
   the same expo-router surface both schemes land on.

## Owner checklist when opting in

1. Publish `assetlinks.json` with the release SHA-256.
2. Publish `apple-app-site-association` (team ID + bundle id).
3. Add the `intentFilters` block to `app.config.ts` (android) + the
   Associated Domains entitlement (ios).
4. Rebuild via the signed lane; verify with `adb shell am start -a
   android.intent.action.VIEW -d "https://ly.ulara.app/student/dashboard"`.
