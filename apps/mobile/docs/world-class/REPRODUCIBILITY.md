# REPRODUCIBILITY — inputs → outputs map (QA APK + unsigned IPA)

**Status**: law (A1-13) · Everything here is proven by real dispatches on `app/world-class` (run URLs in `PHASES.md`).

## Android QA APK (`android-apk.yml`, lane=qa)

| Stage | Input | Tool | Output |
|---|---|---|---|
| install | `package-lock.json` (root + `apps/mobile` + `tools/`) | `npm ci` (lockfile-exact everywhere) | `node_modules` |
| cache | `apps/mobile/package-lock.json` + `app.config.ts` | `actions/cache` (`android-apk-v2-*`), hit printed in the log | Gradle caches/wrapper |
| build | channel `qa`, `ULARA_VERSION_CODE=run_number` | `scripts/build-android-local.sh` (debug keystore, `ALLOW_DEBUG_KEYSTORE=1`) | `app-release.apk` (debug-signed) |
| verify | artifact | `apksigner verify` + `aapt dump badging/permissions` + `unzip` (Hermes lib check = hard gate) | `ulara-qa.apk` + `.sha256` + `ulara-qa-facts.txt` |
| gates | raw universal APK ≤ 129,400,000 B (`size-budget:qa-apk`, hard; baseline 112,558,054 B on disk — the artifact ZIP compresses to ~43.7 MB) · Hermes ON (`libhermesvm.so`, hard) · R8 state (report) | job summary carries bytes/versionCode/versionName/targetSdk/minSdk/permissions count | |
| name | `ulara-qa-apk-<full sha>` (deterministic) | | 30-day retention |

Rebuild of the same commit → same lockfile tree + same version arithmetic → the only allowed variance is cache warmth (timestamps inside the APK zip), which does not change behaviour or size class. Cold vs warm cache minutes are recorded in `PHASES.md`.

## Unsigned iOS IPA (`build-ios-sidestore.yml`)

| Stage | Input | Tool | Output |
|---|---|---|---|
| install | lockfiles (npm) + `Podfile.lock` (pods download cache `pods-dl-*`) | `npm ci` + `pod install` | deps |
| build | Xcode/SDK printed (`xcodebuild -version`, `--show-sdk-version`) | archive → `Payload` → `ditto` zip | `Ulara.ipa` (unsigned) |
| verify | artifact | ZIP integrity · Payload layout · bundle id `ly.ulara.app` · arm64 · Mach-O platform IOS · no `_CodeSignature` · embedded API host = current production · no retired host | `build-info.json` + `SHA256SUMS.txt` + `ipa-facts.txt` |
| gates | size ≤ 25 MB (`size-budget:ipa`, hard) · privacy manifest + purpose strings (report-only, feeds STORE-READINESS) | summary carries bytes/Xcode/SDK/privacy | |
| name | artifact `Ulara-unsigned-ipa` (renameable via `ipa_name` input) | | 30-day retention |

Publishing happens ONLY from main pushes (rolling `sidestore-latest`); a branch dispatch never publishes — this is asserted by the `github.ref == 'refs/heads/main'` condition on the publish step and re-verified every dispatch on this branch.

## Capture rig (`mobile-capture-r366.yml`)

- Seeded local backend (embedded PG → migrate → seed → backend :4000, API host pinned to 10.0.2.2 for the emulator), login journey as a HARD gate (`capture-combo.sh` + `verify-login.js` requiring a successful `LoginEvent` row), then data-driven deeplink sweeps from `routes-<ROLE>.txt`.
- Deterministic naming: `shots/<TAG>/<ROLE>/<NAME>.png`; cold/warm start timings at `shots/$DEVICE/cold-start-<DEVICE>.txt`.
- Installs lockfile-exact (`npm ci` including `tools/`), release lane untouched, no publish.

## Failure-message law (A1-15)

Every hard gate in this lane fails with `::error::gate=<gate-id> — <what failed> (fix: <path>)`. The net `apps/mobile/src/test/ci-law.test.ts` greps the workflows to keep this shape (and to keep installs lockfile-exact).
