# Research: 002-app-world-class

**Date**: 2026-12-06 · All external claims are cited in the full study; this file holds decisions and pointers.

## R1. Reference study (committed)

`apps/mobile/docs/world-class/BENCHMARK-2.md` — source-cited study of cold start/splash, onboarding, auth forms, home hero, lists, tab bars, sheets, empty/error/offline, haptics, dark mode + contrast, RTL/Arabic typography, performance/store readiness. Primary sources: Android SplashScreen API + launch-time/Vitals docs, Apple HIG (Launching, Onboarding, Text fields, Tab bars, Sheets, Alerts, Playing haptics, Typography, RTL), WCAG 2.2, NN/g (progressive disclosure, skeleton screens), Shopify FlashList v2 docs, expo docs (splash-screen, font, image, haptics, router), UAX #9 bidi isolates, Play target-API policy (API 36 from Aug 31 2026), Apple privacy manifests + upcoming SDK requirements, Material 3 navigation/canonical layouts.

Decision-bearing numbers from the study:
- Splash geometry (Android 12+): 240×240 dp icon in 160 dp circle with icon background; 288×288/192 dp without.
- SMS Retriever: message ≤ 140 bytes + 11-char app hash (contract for any OTP flow).
- WCAG AA: 4.5:1 body / 3:1 large+non-text; Android 14+ non-linear font scaling to 200% must not clip; SDK 35+ enforces edge-to-edge on Android 15+.
- `Intl.NumberFormat('ar-EG')` emits U+061C by default in percent style → the formatter must strip it and set explicit fraction digits («٧٨٫٤٪»).
- Play target API 36 deadline (Aug 2026) → A1 pins targetSdk ≥ 36 readiness checks.

## R2. Repo facts that shaped the plan

- Route census 134 screens + 13 layouts; FlashList in 32 files (83 mentions) vs 6 FlatList files; house pattern `DataList`; cursor paging via `usePagedList` — lists work is consolidation + nets, not a rewrite.
- Gates already enforcing identity law: `design-law.test.ts`, `target-size.test.tsx`, `a11y-labels.test.tsx`, `pressable-role.test.ts`, `fixed-height-text.test.ts`, `contrast.test.ts`, `web-parity.test.ts`, `navigation-stability.test.tsx`, `render-net.test.tsx` (+ authed/poisoned), `calendar-grid.test.ts`, `alerts-refresh.test.tsx`, per-primitive UI tests.
- CI: `mobile.yml` gates incl. JS ≤ 8 MB/platform + export both platforms; capture rig (KVM pixel_5/tablet[/6_pro], Maestro login gate + `verify-login.js` DB proof); `android-apk.yml` QA lane; `build-ios-sidestore.yml` (macos-26); `mobile-soak.yml` network-chaos + session-survival; `mobile-builds-ledger.yml` (main-only); deadcode ratchet; size-gate.
- Capture rig extension points: role `routes-*.txt` files (data-driven deeplink sweeps; now 122 routes vs 107 documented), `capture-combo.sh` combo calls, `plan` job device JSON.
- Known red on main: zero-trace job (retired brand string in git history) — out of lane, documented.

## R3. Alternatives considered & rejected

- **Rewrite lists with a new virtualization lib** — rejected: FlashList v2 already the house standard; nets + consolidation achieve the goal with less risk.
- **Own theming overhaul** — rejected: `ThemeProvider` + web parity tests exist; only gap-filling (AA pairs, increased contrast) is additive.
- **Replace auth screens' logic** — forbidden (frozen); presentation-only changes.
- **EAS/OTA for faster delivery** — forbidden by docs (`docs/mobile.md`); Actions-only delivery stays.
- **Committing store screenshots to the repo** — rejected; heavy evidence stays in CI artifacts (size-gate would block anyway).

## R4. Open items carried to tasks

- Cold-start baseline numbers pending baseline capture run (instrument exists: `cold-start-<device>.txt`).
- Owner-role onboarding step-2 variant capture gap (student fixture only today).
- Master-detail second/third pairs (courses detail, calendar day sheet) — B1-RECHECK proposals, folded into A4/A6 tasks.
- `?facilityId=` server-side filter consumed by `institution/facilities` (documented follow-up on main; logged to API-REQUESTS if the endpoint shape blocks).
