# WP2 — the /app distribution sheet (D02)

Head: (this commit) · on top of WP1 (90c19f71).

## What changed

- `frontend/apk-release-plugin.ts` (vite plugin, build-time only) —
  reads the release's OWN facts without the rate-limited REST API:
  HEAD the direct APK URL → exact byte size; GET the release's
  SHA256SUMS.txt asset → the full sha-256; releases.atom → the released
  version (fallback: the mobile app config's static version). Writes
  `src/data/apk-release.generated.ts` + regenerates the APK-direct QR
  `public/media/app/qr-apk.svg` (deterministic, only rewritten when
  bytes differ). Every value degrades to null on network failure — the
  page shows «—», never an invented number.
- `src/pages/AppDownloadPage.tsx` — the file-facts block (version /
  size «112.4 ميغابايت (112,400,126 bytes)» / the full 64-hex
  SHA-256, all Latin digits through the one formatter), a 4-step
  install list, the QR for the DIRECT APK URL, the strengthened
  releases-page fallback, and the live version seat: /status's
  `latestAppVersion` wins when the server publishes it (labelled live),
  otherwise the build-time value with its honest «من آخر بناء عند نشر
  هذه الصفحة» hedge. A failed /status call keeps the clear message and
  the facts stay valid.
- `tests/e2e/app-download.e2e.ts` (5 tests, Pixel 7 · Android Chrome
  emulation) — pins the D02 acceptance: the tap really fetches the APK
  (200 + `application/vnd.android.package-archive`, body cancelled
  after headers; a ranged GET answers 206), the facts render, the live
  version seat, the QR DECODES to the APK URL (jsQR over the rendered
  pixels — this pin caught the generator first shipping a broken
  stroke-based path that rendered as a solid plate), one h1, every
  control ≥44px, zero console errors.
- deps: `qrcode` (build-time QR matrix) + `jsqr` (the decode pin) as
  frontend devDependencies — package.json + the root lockfile carry the
  additive entries.
- D01-follow-up fix for WP1's CI: ScrollSpine's two exported interfaces
  unexported (deadcode ratchet: knip.unusedExportedTypes 215→217 → 215).

## Verification (measured, this tree)

- e2e app-download: 5/5 (12-14s).
- /status live values: fixture override `latestAppVersion: '9.9.9'` →
  the page shows v9.9.9 with no hedge; the standard fixture (mirrors
  production's null) → v1.0.0 + the «من آخر بناء» label.
- r376 sweep /app (14 cells): P0 0 · P1 0 · P2 0.
- The generated facts at build time (measured this build): version
  1.0.0, size 112,400,126 bytes, sha256
  1af872bc5979e3dda0850aa4a57c3fa8d15bccf26c70bc09e61e61c67ad53837 —
  cross-checked against the live SHA256SUMS.txt asset.
- deadcode ratchet locally: 0 regressed (after the interface fix), 0
  improved pending re-pin.

## Gates

| gate | result |
|---|---|
| `npx tsc --noEmit` (frontend) + test tsconfig | clean |
| `npx vitest run` | 3062/3062 |
| `npx eslint src` | clean |
| `scripts/brand/zero-trace.sh` | PASS |
| `scripts/check-colors.sh --strict` | PASS |
| `scripts/check-raw-css.sh --strict` | PASS |
| `scripts/check-motion-tokens.sh` | PASS |
| `scripts/check-csp-hash.sh` | PASS |
| `scripts/check-bundle-size.mjs` | PASS (859.9 KB gz ≤ 878, entry 52.4, pdf 95.7) |
| `scripts/deadcode/check.sh` | 0 regressed (WP1's push was red: unusedExportedTypes 215→217 — fixed here) |
| r376 copy-lint | 387 files, 0 violations |
| r376 check-meta | 12 routes, 0 findings |
| r376 sweep (/app, 14 cells) | 0 findings |
| stylelint ratchet | unchanged pre-existing red (shared/design.css duplicate selector; stylelint@16 version drift — also red on the unmodified base) |

## Evidence

`docs/redesign/r378/web/evidence/wp2/{before,after}/` — /app at 360 and
1920, scroll 0 and 35% (webp, ≈108KB total).

## Open

- The version seat reads the value lane M will publish (D15). Until
  /status carries latestAppVersion, the page shows the build-time value
  with its honest label.
- The QR decodes at 168px on the emulated Pixel 7; no physical-device
  scan was performed (none available in this environment).
