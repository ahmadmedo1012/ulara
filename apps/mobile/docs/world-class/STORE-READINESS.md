# STORE-READINESS — the submission checklist (002-app-world-class A15-03)

**NO submission performed — every item below is preparation + audit. The
accounts, keys and submits are OWNER-ONLY (see
`specs/002-app-world-class/OWNER-ONLY.md` §2).**

## 1. Permissions audit (the honest minimum)

### Android (app.config.ts → the prebuilt manifest)

| permission | why | gate |
|---|---|---|
| INTERNET | the API client + the dev-client proxy | law (network app) |
| POST_NOTIFICATIONS (API 33+) | the value-shown push ask (NotificationsScreen) — the ask never fires at first open | runtime, user-initiated |
| VIBRATE | the haptics door (src/haptics.ts) | local feedback only |
| CAMERA / READ_MEDIA_* | NOT declared — no camera/media feature ships | the audit's absence proof |

- The manifest is audited by the A1-12 privacy/purpose-strings gate
  (`android-apk.yml` — every permission must name its purpose or the
  build fails).
- targetSdk 36 (the A1 readiness work), versionCode 2,000,169
  (ULARA_VERSION_CODE=169 × 10,000 scheme, VERSIONING.md).

### iOS (PrivacyInfo.xcprivacy — aggregated)

- The build aggregates the SDK manifests (Xcode 26.6 "Privacy Manifest
  Aggregation", proof run 47550406413): Constants / Application /
  Device / FileSystem / Notifications / SystemUI.
- The app's OWN manifest declares: user defaults + file timestamps
  (the session/settings family) — no tracking domains, no IDFA, no
  ad SDKs.
- Purpose strings: the A1-12 gate audits every Info.plist string
  against its feature (none ship unexplained).

## 2. Screenshots (A11-07)

- Produced by the CI capture rig (mobile-capture-r366 artifacts):
  Arabic-first, light/dark, phone + tablet, per-role hero screens
  (the role homes' LargeTitle seats), the auth family, the calendar,
  the course detail.
- Kept as CI artifacts (never committed — the size-gate law); the
  owner downloads the run's artifacts for the store console.

## 3. Content rating

- No gambling, no user-to-user payments, no mature content, no ads:
  the honest questionnaire answers are IARC's lowest tiers
  (Android: Everyone / 3+; iOS: 4+).
- The AI assistant surface (assistant.tsx) is an academic helper with
  server-side quota + citations — no unmoderated UGC beyond the
  community posts (which the backend moderates; the client renders the
  server's truth).

## 4. Data safety / privacy label

- Data collected: account identity (email, name, university id), the
  academic records the role needs, push tokens (device), crash-free
  telemetry (Sentry — main's lane).
- NOT collected: location, contacts, advertising id, browsing history.
- Encrypted in transit (HTTPS + the token refresh law); SecureStore for
  the secrets (A3-12's frozen surface).

## 5. Build artifacts

| artifact | lane | gate |
|---|---|---|
| QA APK (debug-signed, universal) | android-apk.yml `lane=qa` | size-budget:qa-apk 60 MB · Hermes hard gate |
| Unsigned IPA (SideStore distribution) | build-ios-sidestore.yml | size-budget:ipa 25 MB |
| Release signing | OWNER-ONLY §4 | never touched by the agent |

## 6. The submission-order line

Owner: (1) rotate the PAT (OWNER-ONLY §7) → (2) the real-phone session
test (§1) → (3) FCM/APNs keys (§3) → (4) store accounts (§2) → (5)
approve + merge the PR (§6).
