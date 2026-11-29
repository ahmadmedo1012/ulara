# r375 releases

## Android (signed, direct channel)
- Release: https://github.com/ahmadmedo1012/ulara/releases/tag/latest (asset `ulara.apk`, 112398762 bytes, `SHA256SUMS.txt`).
- Built from main commit `1c7ab2c46eeaddb8596ed6eb6f80511181762f3c` by the `Android APK (direct)` workflow, run 46285511571, job "Release APK (signed · rolling latest)": success. The workflow verifies the signer with `apksigner verify --print-certs` and pins it against the recorded fingerprint before publishing.
- APK SHA-256: `ac86ccc1d082cec12cb0588fdbb8535c208aac1b8e462cf8565caafda582d5dc`
- Signing certificate SHA-256: `02:0B:60:D3:90:80:DD:87:1A:5B:A5:6C:46:08:FB:50:5A:CE:BF:22:D0:FF:F4:FF:A5:90:CC:47:CB:D4:84:4D` (CN=Ulara, Tripoli, LY). Same value as the release page.
- Gates on that commit: CI green (E2E 172/0, r305 105/0, a11y 0/0, 0 flaky), Mobile native build + 5-role smoke green, Size gate, deadcode, Deploy (Vercel) with production buildId `1c7ab2c46eea`.

## iOS (unsigned)
- Workflow `Build unsigned iOS IPA (SideStore)`, run 46285511584, publishes `Ulara.ipa` to the `sidestore-latest` release (pre-release). It is unsigned on purpose: installable through SideStore with the owner's Apple ID, not through the App Store or TestFlight.

## Open owner decisions (listed once, none blocks the work)
1. Apple Developer account: needed for a signed IPA, TestFlight and the App Store.
2. Expo push `projectId`: needed for real push tokens.
3. Store accounts (Play Console, App Store Connect): needed to publish beyond the direct channel.
4. Vercel dashboard: confirm the Production Branch is `main` (the production build id already follows main).
