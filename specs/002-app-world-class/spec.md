# Feature Specification: 002-app-world-class (mobile app + build pipeline)

**Feature Branch**: `app/world-class`
**Created**: 2026-12-06
**Status**: Draft → in progress
**Input**: Task A — make the ULARA mobile app world-class by every standard (first launch → last screen) and make its GitHub Actions Android/iOS build pipeline boringly reliable, delivered as one branch → one PR through Spec Kit.
**Owner**: Ahmed (Libya, Arabic) · **Repo**: `github.com/ahmadmedo1012/ulara` · **Lane**: `apps/mobile/**` + mobile workflows. Parallel lanes (web appearance `frontend/**`, backend, app-phase lane on `main`) are out of scope and untouchable.

---

## 1. Baseline (measured, not assumed)

Facts this spec is built on (sources: `apps/mobile/docs/phase-app/B0-INVENTORY.md`, `docs/spec-kit/SUMMARY.md`, code census of 2026-12-06 on `origin/main` @ `29c8f9e`):

- Stack: Expo ~58.1, RN 0.88.1, React 19.3, Reanimated 4.7.2, FlashList 2.3.3, expo-router, Hermes, zustand, TanStack Query 5, gorhom bottom-sheet 5. Arabic-first force-RTL (`src/lib/rtl.ts`).
- Route census: **147 route files = 134 screens + 13 layouts**. Groups: student 30, institution 20, teacher 19, owner 14, shared top-level 14, admin 12, quality 8, auth 5, colleges 3, training 3, vision 2, competitions 2, onboarding 1, select-institution 1, legal 1, modals 1, +not-found 1.
- Already shipped on main (do NOT redo): 48 dp touch floor + nets; theme default = system; web/mobile token parity (palette, radius, spacing, motion); onboarding a11y; side rail ≥ 840 dp in all 5 role layouts; Messages master-detail; keyset cursor paging (notifications/messages/quality alerts); pull-to-refresh on alerts board; haptics default ON with opt-out + grammar (`src/haptics.ts` door); Arabic leading 1.35 floor; reduced-motion stack cross-fades.
- Full census + gap ranking: `apps/mobile/docs/world-class/CENSUS.md`. Reference study: `apps/mobile/docs/world-class/BENCHMARK-2.md` (source-cited).
- Doc corrections folded into baseline: master–detail IS shipped (Messages, `59debb1`) — B1-RECHECK stale; haptics default ON (`513333a`); spacing/motion parity closed (`1394182`). Capture rig route lists grew 107 → 122; CAPTURE-SPEC numbers are stale.
- Known honest limits carried forward: push delivery config-blocked (owner FCM/APNs), payment screens honest 🚫, first-launch RTL quirk (force-RTL effective from second launch; reload retired — documented), dev-gallery dev-guarded.

## 2. Clarifications (speckit-clarify — answered from evidence, never asked)

| # | Question | Decision (evidence) |
|---|----------|---------------------|
| C1 | Cold-start budget number? | TTFD p50 ≤ 2,500 ms on the rig's mid-tier device (BENCHMARK-2 §1, inference; baseline measured first, then improved). TTID/TTFD from `am start -W` is the instrument (`cold-start-<device>.txt`). |
| C2 | Onboarding length cap? | ≤ 4 panels, skip in one tap, never re-presented after skip (HIG Onboarding; NN/g progressive disclosure). Existing 4-slide tour is the base; polish, don't extend. |
| C3 | Bundle budget? | Existing law stands: JS ≤ 8 MB per platform in `mobile.yml`; phase A14 may tighten, never loosen. |
| C4 | Which devices for evidence? | Rig matrix: pixel_5 + pixel_tablet (quick), + pixel_6_pro (full); themes light/dark; fonts 1.0/2.0; portrait/landscape; size matrix 320×568/360×640. |
| C5 | New endpoints missing for a screen? | Never invent: log to `apps/mobile/docs/world-class/API-REQUESTS.md`, keep the honest existing state. |
| C6 | Exam screens feedback? | Silent: no haptics, no sound (HAPTICS-AUDIT + DESIGN r374). Nets enforce. |
| C7 | Numerals? | Arabic-Indic via the one formatter («٧٨٫٤٪»), Latin/IDs wrapped in bidi isolates (BENCHMARK-2 §11; UAX #9). |
| C8 | iOS build proof without store accounts? | `build-ios-sidestore.yml` unsigned IPA dispatched on the branch ref (A1/A15 evidence). Publishing happens only from main and is not this lane's act. |
| C9 | What "finished" means | Zero unchecked tasks + analyze zero-critical + converge Converged + `FINAL.md` (A4). Anything impossible for the agent is owner-only, listed in `OWNER-ONLY.md`. |

## 3. User stories & acceptance scenarios

Priorities: P1 = visible in the first minute on a real phone / pipeline trust; P2 = depth & polish; P3 = convergence & store readiness.

### US1 — Pipeline excellence (P1) [phases A1, A0]

**Why this priority**: the owner must be able to trust every push: deterministic, fast, observable builds; this is the rig every other story verifies through.

**Independent test**: dispatch `android-apk.yml lane=qa`, `build-ios-sidestore.yml`, `mobile-capture-r366.yml matrix_set=quick` on `app/world-class` → all green with job summaries carrying size/bytes/hash; minutes measured before/after.

**Acceptance scenarios**
1. **Given** a push to `app/world-class`, **When** CI runs, **Then** QA APK artifact exists with deterministic name; job summary shows APK/IPA/JS bytes and hashes.
2. **Given** a PR touching mobile workflows, **When** a cache key is missed, **Then** the failure message names the failed gate and fix path (no silent retries that mask breakage).
3. **Given** the same commit built twice, **When** installs run, **Then** installs are lockfile-exact (`npm ci`/`--frozen-lockfile` everywhere) and Gradle/Metro/CocoaPods caches hit.
4. **Given** versionCode/CFBundleVersion injection, **When** two runs of the same branch compare, **Then** numbers are monotonic and derived from `run_number` (documented scheme, jest net on the version-code derivation).
5. **Given** the iOS leg, **When** the unsigned IPA builds on the branch ref, **Then** the artifact uploads and nothing publishes (publish stays main-only).

### US2 — First launch & identity (P1) [phases A2, A8]

**Why this priority**: the first minute is the owner's definition of visible progress; splash → first frame must be seamless and on-brand.

**Independent test**: capture rig cold-start timings + sheets of first-run tour, splash, and first authed home on both themes at font 1.0/2.0.

**Acceptance scenarios**
1. **Given** a cold start on Android 12+ / iOS, **When** the app launches, **Then** native splash (SplashScreen API / launch screen) shows brand paper + indigo mark, no white flash, no layout jump when React mounts.
2. **Given** font loading, **When** the shell paints, **Then** Baloo Bhaijaan 2 / Readex Pro are preloaded before first paint (no FOUT), diacritics never clip at 1.0 or 2.0 scale.
3. **Given** the launcher, **When** inspected, **Then** adaptive + monochrome (themed) Android icon are correct; iOS icon light/dark/tinted variants are correct; bundle id/display names correct in Arabic and English.
4. **Given** 20 cold starts on the rig, **Then** TTFD p50 ≤ 2,500 ms and the number is recorded in `FINAL.md`.

### US3 — Onboarding, auth & forms (P1) [phase A3]

**Why this priority**: every new user passes here; auth logic itself stays frozen (owner verifies on a real phone).

**Independent test**: jest nets on auth screens (autoComplete/textContentType matrix, validation timing, return-key chain) + capture sheets of login/register/reset/OTP in both themes and font 2.0.

**Acceptance scenarios**
1. **Given** any credential field, **When** inspected, **Then** it declares the correct `autoComplete` (username/new-password/current-password/email/one-time-code/sms-otp) and iOS `textContentType` equivalent.
2. **Given** inline validation, **When** the user blurs a field, **Then** errors appear (Arabic copy from the central strings), and no error fires mid-typing; submit shows busy → success/failure with no dead ends.
3. **Given** the keyboard opens on a small phone, **Then** no field hides behind the keyboard (keyboard-aware Screen law already on main; nets keep it).
4. **Given** an OTP entry, **Then** per-platform autofill hints are set and the return key chains the form order.
5. **Given** auth/session/offline-queue code, **Then** behaviour and tests are byte-identical to main (frozen law) — only presentation changes.

### US4 — Role homes & data surfaces (P1) [phases A4, A5]

**Why this priority**: homes are where daily minutes are spent; lists are most of the app's content area.

**Independent test**: capture sheets per role home (5 roles × light/dark × font 1.0/2.0 × phone/tablet); list-scroll frame recording from the rig; memory during long scrolls.

**Acceptance scenarios**
1. **Given** each role's home, **Then** exactly one clear "continue / next step" hero exists, calm hierarchy below (≤ 3 secondary cards), skeletons not spinners, pull-to-refresh, and the same type/radius/spacing scales as the web.
2. **Given** any unbounded list, **Then** it runs FlashList (or the `DataList` house pattern) with stable keys, cursor paging via `usePagedList`, and skeleton → content with zero layout jump.
3. **Given** offline vs error vs empty, **Then** the three states are visually distinct and illustrated per the honesty law (mascot in empty only; error uses the system glyph + Arabic copy + code).
4. **Given** a retry after error, **Then** loaded pages are kept and only the failed request re-issues.
5. **Given** a long scroll on the rig, **Then** memory stays flat and dropped frames are recorded before/after (target: no regression, improvement recorded).

### US5 — Navigation, components & shape language (P2) [phases A6, A7]

**Acceptance scenarios**
1. **Given** tab bars/headers, **Then** large-title behaviour, stack/sheet transitions, predictive back (Android), swipe-back (iOS) all work; no dead-end screens; state restores after process death.
2. **Given** tablets ≥ 840 dp, **Then** the side rail is the shell for all roles and master-detail pairs grow where a pair exists.
3. **Given** the component kit, **Then** buttons (all states incl. loading/destructive), inputs, chips, cards, sheets, dialogs, toasts, tabs, switches, progress, avatars all speak the 22 px radius + pill language with one elevation system per platform; duotone glyphs crisp at every density.
4. **Given** deep links `ulara://` (and app/universal links), **Then** every route resolves or a clear not-found appears; links mirror the web's routes.

### US6 — Themes, motion, art (P2) [phases A9, A10, A11]

**Acceptance scenarios**
1. **Given** light/dark/system, **Then** true dark parity with AA contrast in both (contrast net extends to any new pair); edge-to-edge insets correct on Android 15/16; increased-contrast and font scaling to 200% never clip Arabic text.
2. **Given** motion, **Then** one easing family; enter/exit kit respects reduce-motion; sheets/swipe gestures feel tuned; haptics follow the audit grammar; exam/assignment screens emit none; 60 fps on mid-range device in rig recordings.
3. **Given** onboarding/empty/error art, **Then** original ULARA illustrations (mascot only in empty/error), `expo-image` with sizes + placeholders everywhere, store screenshot sets generated as CI artifacts (Arabic, light/dark, phone + tablet) — not committed if heavy.

### US7 — Platform polish, a11y & RTL, performance (P2) [phases A12, A13, A14]

**Acceptance scenarios**
1. **Given** Android, **Then** Material 3 touches, notification channels, share sheet, back-gesture tolerance, foldables/tablets, 48 dp everywhere.
2. **Given** iOS, **Then** HIG safe areas, context menus, native-feeling sheets, large text support, no clipped Dynamic Island content.
3. **Given** TalkBack/VoiceOver in Arabic, **Then** every interactive node has labels/roles/states, focus order is sane, live regions announce list/errors, directional icons mirror, numbers/Latin are isolated, reduced motion respected — nets fail CI on any new gap.
4. **Given** the soak workflow, **Then** crash-free/ANR-free flows under network chaos; startup/memory/re-render numbers recorded before/after.

### US8 — Convergence & store readiness (P3) [phase A15]

**Acceptance scenarios**
1. **Given** a second full capture census, **Then** every screen group improved vs A0; `feature-parity.md` rows closed or honestly logged.
2. **Given** store-readiness docs, **Then** permissions, privacy manifest, screenshots, content-rating checklist exist WITHOUT submitting anything.
3. **Given** `/speckit-analyze` + `/speckit-converge`, **Then** Converged with zero unchecked tasks and `FINAL.md` (marker `APP-WORLD-CLASS-FINAL`, head SHA, per-phase before/after numbers, reviewer scores, run URLs, empty not-done list).

## 4. Non-goals

- No backend/API/Prisma/OpenAPI changes; no `frontend/**` changes; no auth/session/offline behaviour changes; no EAS/OTA; no store submission; no new release lanes; no merges to main by the agent.
- No game vocabulary, no mascots outside empty/error, no third-party brand references (zero-trace).

## 5. Dependencies & constraints

- The CI rig is the only "eyes" (KVM emulators, macOS runners); evidence lives in run artifacts, not the repo.
- Frozen contracts (`CONTRACTS.md`); token consumption additive only; app-local seats under `src/brand/` documented.
- Parallel lanes push to `main`: hourly rebase, conflicts on non-app files resolved in main's favour.

## 6. Review & done criteria

- Fresh-context independent review ≥ 9/10 for every reshaped screen family (reviewer never edits the code).
- Every rule introduced ships a jest net; every phase ships before/after sheets + numbers.
- Finished = §US8.3 exactly.
