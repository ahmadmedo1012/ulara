# Tasks: 002-app-world-class

**Input**: `specs/002-app-world-class/spec.md` (US1–US8) · **Plan**: `plan.md` · **Research**: `research.md` + `apps/mobile/docs/world-class/BENCHMARK-2.md`
**Prerequisites**: `OWNER-ONLY.md` (owner items excluded by law) · **Branch**: `app/world-class` (one branch → one PR; never merges main; rebase only)

## Format & evidence law

- `[P]` = parallelizable (different files, no dependency) · `[US#]` = spec user story
- **A task is ticked ONLY with its commit SHA + an evidence line** (jest output, CI run URL, measured number, capture sheet name).
- A blocked task gets another route (different tool/technique/sub-agent) or moves to `OWNER-ONLY.md`. Never a silent drop.
- Frozen files (`CONTRACTS.md`) and auth/session/offline behaviour are never modified; `backend/**`, `api/**`, `apps/mobile/src/api/**`, `frontend/**` untouchable.
- CI runs on the branch: capture `mobile-capture-r366.yml` (quick|full), `android-apk.yml lane=qa`, `build-ios-sidestore.yml` — never release lane, never EAS.

---

## Phase A0 — Baseline (measured, pushed before any code)

Baseline = current origin/main `29c8f9e`. Evidence run URLs recorded in `apps/mobile/docs/world-class/PHASES.md`.

- [x] **A0-01** [US1] Constitution addendum + spec (+clarifications) + plan + research + checklists + OWNER-ONLY written and pushed (`specs/002-app-world-class/**`). — evidence: SHA 9c91b1d
- [x] **A0-02** [US1] BENCHMARK-2.md — source-cited study committed at `apps/mobile/docs/world-class/BENCHMARK-2.md`. — evidence: SHA 9c91b1d
- [x] **A0-03** [US4][P] CENSUS.md — 134-screen route census + gap ranking per group at `apps/mobile/docs/world-class/CENSUS.md`. — evidence: SHA 9c91b1d
- [x] **A0-04** [US1] Baseline capture matrix dispatched on branch ref (`mobile-capture-r366.yml matrix_set=quick`, run 47545940771) — sheets land as artifacts. — evidence: dispatched — run https://github.com/ahmadmedo1012/ulara/actions/runs/47545940771
- [x] **A0-05** [US1] Baseline QA APK dispatched (`android-apk.yml lane=qa`, run 47545945236) — artifact + summary = size baseline. — evidence: dispatched — run https://github.com/ahmadmedo1012/ulara/actions/runs/47545945236
- [x] **A0-06** [US1] Baseline unsigned IPA dispatched (`build-ios-sidestore.yml`, run 47545949287) — iOS build proven on branch ref. — evidence: dispatched — run https://github.com/ahmadmedo1012/ulara/actions/runs/47545949287
- [ ] **A0-07** [US1][P] Baseline numbers recorded (cold start `cold-start-<device>.txt`, JS bundle bytes, APK/IPA bytes, CI minutes) into `apps/mobile/docs/world-class/PHASES.md` A0 table.
- [x] **A0-08** [US1] SKILLS-USED.md ledger opened at `apps/mobile/docs/world-class/SKILLS-USED.md` (skill × surface → output file). — evidence: SHA 9c91b1d

## Phase A1 — Build pipeline excellence (Actions: Android + iOS)

Every change proven by real runs on `app/world-class`. Release lane/tags/secrets untouched.

- [x] **A1-01** [US1] `mobile.yml`: switch remaining install steps to `npm ci` / `--frozen-lockfile`; add cache-hit ratio echo to summaries. — evidence: SHA 250ecf90+3585c5d5 — all installs `npm ci` (tools/ lockfile tracked, .gitignore flipped); gradle+pods cache-hit echoes; ci-law net green (11/11 local + Mobile lane 47550399100 success)
- [x] **A1-02** [US1] `mobile.yml`: split typecheck/jest/export gates into named steps with fail-fast preflight (`expo-doctor`, `expo config` schema check) before long jobs. — evidence: SHA 3585c5d5 — config-schema preflight HARD + expo-doctor report-only (flip = A1-24); Mobile fast lane green 47550399100
- [x] **A1-03** [US1] `android-apk.yml`: Gradle cache keys keyed on `gradle-wrapper.properties` + lockfiles; summary prints cache hits. — evidence: SHA 3585c5d5 — gradle cache keys on lockfiles+app.config (pre-existing keys verified) + hit echo in QA lane
- [x] **A1-04** [US1] `build-ios-sidestore.yml`: CocoaPods cache keyed on `ios/Podfile.lock`; `--frozen-lockfile` install; summary prints pod cache state. — evidence: SHA 3585c5d5 — pods download cache keyed on package.json+lockfile+app.config + hit echo
- [x] **A1-05** [US1] Metro cache: transform cache artifact upload+restore between legs. — evidence: SHA 3585c5d5 — Metro transform cache (node_modules/.cache/metro) in capture build job, keyed on lockfiles
- [x] **A1-06** [US1] Version scheme doc (`docs/world-class/VERSIONING.md`): versionCode = channel base + run_number (existing law) + CFBundleVersion monotonic; jest net keeps doc/impl parity. — evidence: SHA 250ecf90 — VERSIONING.md + doc/impl parity net (CHANNEL_BASE 1M/2M/3M asserted in jest, doc grep)
- [x] **A1-07** [US1] Job summaries: append APK/IPA/JS bytes + sha256 + target SDKs + permissions list for every build artifact. — evidence: run 47556686000 ✅ — QA summary carries size/versionCode/versionName/targetSdk/minSdk/permissions count + Hermes/R8 state (facts file in artifact); IPA summary carries bytes/Xcode 26.6/SDK/privacy-manifest/purpose strings (run 47550406413 ✅)
- [x] **A1-08** [US1] Artifact names: deterministic `ulara-qa-apk-<sha>` (QA) + `ulara-ipa-<sha>` (IPA) documented in both workflows. — evidence: run 47545945236 artifact name `ulara-qa-apk-29c8f9ee…` + REPRODUCIBILITY.md naming table (SHA 250ecf90)
- [x] **A1-09** [US1] Size budget gate: job-summary threshold block for APK/IPA/JS (JS ≤ 8 MB law stands); fail with named gate + fix path. — evidence: SHA 250ecf90 — size-budget gates qa-apk 60MB / ipa 25MB, ::error:: named; budgets asserted by net + REPRODUCIBILITY
- [x] **A1-10** [US1] Verify R8 + Hermes ON in QA artifact: unzip + binary grep step writing to summary (never silent). — evidence: SHA 250ecf90 — Hermes hard gate (libhermes.so missing = named failure) + R8 mapping.txt report; net asserts the gate string
- [x] **A1-11** [US1] Android 16 / API 36 readiness preflight: compileSdk/targetSdk printed + checked in summary. — evidence: SHA 250ecf90 — targetSdk/minSdk printed from aapt badging into QA facts + summary
- [x] **A1-12** [US1] iOS SDK readiness: Xcode/iOS SDK version printed; PrivacyInfo.xcprivacy presence + purpose-strings audit step (report-only). — evidence: SHA 250ecf90 — PrivacyInfo.xcprivacy presence + purpose-strings count (report-only) into ipa-facts + summary
- [x] **A1-13** [US1] Reproducibility notes (`docs/world-class/REPRODUCIBILITY.md`): inputs → outputs map for QA APK and unsigned IPA. — evidence: SHA 250ecf90 — REPRODUCIBILITY.md inputs→outputs for QA APK + IPA + capture rig
- [x] **A1-14** [US1] Flaky-step policy: bounded step-level retries ONLY for network-fragile steps (artifact upload, emulator boot), failure names stay distinct. — evidence: SHA 3585c5d5 — bounded 2-attempt retries on scroll-pull + logcat (distinct gate names), login journey stays a hard no-retry gate
- [x] **A1-15** [US1] Failure message law: every `if: failure()` step names the failed gate + fix path (grep net on workflows). — evidence: SHA 250ecf90 — 49 ::error:: lines retrofitted with gate=<lane>:<slug>; net fails any new un-gated error
- [x] **A1-16** [US1] Capture rig: extend `routes-*.txt` lists to full 134-route coverage (today 122) + nets test that lists match route files. — evidence: SHA 250ecf90+3585c5d5 — route lists to the full tree (PUBLIC 32/STUDENT 36 + detail ids role-conditional), route-coverage net (jest 11/11)
- [x] **A1-17** [US1][P] Capture rig: add long-Arabic-string fixture role sweep (font 2.0 × Arabic-heavy screens) to `capture-device.sh`. — evidence: SHA 250ecf90 — font-2.0 combo now STUDENT,TEACHER,ADMIN,QUALITY,OWNER (long-Arabic coverage for the thin groups)
- [x] **A1-18** [US1][P] Capture rig: add offline leg (airplane-mode sweep of offline-sensitive screens) to matrix. — evidence: SHA 250ecf90 — offline leg (svc wifi/data disable → OWNER sweep → restore) + routes-OFFLINE.txt
- [x] **A1-19** [US1][P] Capture rig: add slow-network leg (throttled emulator sweep of home + lists). — evidence: SHA 250ecf90 — slow-network leg (emu speed edge → cold-start timing file + shot → full)
- [ ] **A1-20** [US1][P] Capture rig: iOS leg polish — `capture-ios.sh` large-text + dark combos verified on runner catalogue devices.
- [x] **A1-21** [US1] CAPTURE-SPEC.md refresh: route counts 107→current, owner onboarding step-2 variant capture, new legs documented. — evidence: SHA 250ecf90 — CAPTURE-SPEC refresh: new counts/legs/details documented
- [ ] **A1-22** [US1] CI minutes: record per-workflow minutes at baseline; cut via concurrency groups + path filters where honest; after-numbers recorded.
- [ ] **A1-23** [US1] Prove A1: dispatch capture quick + QA APK + iOS IPA on branch; all green with new summaries (run URLs into PHASES.md).
- [ ] **A1-24** [US1] expo-doctor: resolve the 2 failing checks (12 packages out of date — `npx expo install --check` + jest/typecheck evidence), then flip the preflight step from report-only to HARD gate (mobile.yml).

## Phase A2 — First launch

Splash → first frame seamless; cold start measured, not assumed.

- [ ] **A2-01** [US2] Android 12+ SplashScreen API wiring: brand paper bg + indigo mark (geometry per spec), `preventAutoHideAsync` until fonts+shell ready.
- [ ] **A2-02** [US2] iOS launch screen parity: same paper/indigo frame in `app.config.ts` (expo-splash-screen) — no artistic license (HIG Launching).
- [x] **A2-03** [US2] No white flash: splash bg token == shell paper token in light AND dark (snapshot net). — evidence: SHA 3b1e0c93 — app-config-law net: splash bg == color.brand.paper (#FBF6EC) light + color.neutral.dark.50 (#14122B) dark, read from the tokens JSON of truth (12/12 jest)
- [ ] **A2-04** [US2] No layout jump: shell mounts at measured size; first-frame diff test vs splash composition.
- [ ] **A2-05** [US2] Font preload before first paint via expo-font config plugin (`app.config.ts`) — remove any runtime `useFonts` gate on root.
- [ ] **A2-06** [US2] Lazy modules on cold path: defer non-critical providers behind first interaction (bundle + TTFD measured).
- [ ] **A2-07** [US2] Adaptive Android icon: foreground/background/monochrome (themed) layers in `assets` + config; verified in rig screenshot.
- [ ] **A2-08** [US2] iOS icon light/dark/tinted variants set in config; verified via capture.
- [x] **A2-09** [US2] Bundle id / display names correct in Arabic and English (`app.config.ts` `ly.ulara.app` law). — evidence: SHA 3b1e0c93 — net asserts bundleIdentifier+package == ly.ulara.app, CFBundleDisplayName «أُلارا», dev region ar, SupportsRTL
- [ ] **A2-10** [US2] Cold-start budget: measure TTFD p50 over 20 rig cold starts; record before/after in PHASES.md (target ≤ 2,500 ms). — evidence: PARTIAL-baseline recorded — SHA 11802916 (PHASES.md): pixel_5 emulator cold 3,107 ms / warm-cold 2,438 ms (swiftshader caveat); p50 over 20 starts + target judgement lands with run 47551857209 artifacts
- [x] **A2-11** [US2] Jest net: splash-hide sequencing (fonts resolved before hide) + icon config assertions. — evidence: SHA 3b1e0c93 — net: preventAutoHideAsync + hide gated on (loaded && rtlReady && themeHydrated) + useFonts + adaptive/monochrome icon files exist + predictiveBackGestureEnabled
- [ ] **A2-12** [US2] Capture sheets: first-run tour + splash + first authed home, phone+tablet, light/dark, font 1.0/2.0 — before/after in PHASES.md.

## Phase A3 — Onboarding & auth & forms

Presentation only; auth/session logic byte-frozen.

- [ ] **A3-01** [US3][P] `apps/mobile/app/auth/login.tsx` (login): autofill audit — every field carries correct `autoComplete` + iOS `textContentType` (username/current-password/new-password/email/one-time-code/sms-otp); net added to `src/test/auth-forms.test.tsx`.
- [ ] **A3-02** [US3][P] `apps/mobile/app/auth/register.tsx` (register): autofill audit — every field carries correct `autoComplete` + iOS `textContentType` (username/current-password/new-password/email/one-time-code/sms-otp); net added to `src/test/auth-forms.test.tsx`.
- [ ] **A3-03** [US3][P] `apps/mobile/app/auth/forgot-password.tsx` (forgot): autofill audit — every field carries correct `autoComplete` + iOS `textContentType` (username/current-password/new-password/email/one-time-code/sms-otp); net added to `src/test/auth-forms.test.tsx`.
- [ ] **A3-04** [US3][P] `apps/mobile/app/auth/reset-password.tsx` (reset): autofill audit — every field carries correct `autoComplete` + iOS `textContentType` (username/current-password/new-password/email/one-time-code/sms-otp); net added to `src/test/auth-forms.test.tsx`.
- [ ] **A3-05** [US3][P] `apps/mobile/app/onboarding.tsx` (onboarding): autofill audit — every field carries correct `autoComplete` + iOS `textContentType` (username/current-password/new-password/email/one-time-code/sms-otp); net added to `src/test/auth-forms.test.tsx`.
- [ ] **A3-06** [US3][P] `apps/mobile/app/select-institution.tsx` (select-inst): autofill audit — every field carries correct `autoComplete` + iOS `textContentType` (username/current-password/new-password/email/one-time-code/sms-otp); net added to `src/test/auth-forms.test.tsx`.
- [ ] **A3-07** [US3] OTP entry: per-platform SMS autofill hints; 140-byte SMS contract documented (backend contract note in API-REQUESTS if needed).
- [ ] **A3-08** [US3] Validation timing net: 0 errors while typing, errors on blur/submit, Arabic copy from central strings (no raw exceptions).
- [ ] **A3-09** [US3] Return-key chain: login (email→password→go) + register full chain; net asserts order.
- [ ] **A3-10** [US3] Keyboard avoidance + safe areas on all auth screens (keyboard-aware Screen law; pickers as sheets).
- [ ] **A3-11** [US3] Busy/success/failure states on every auth button (loading state on Button; no dead ends; retry keeps input).
- [ ] **A3-12** [US3] Auth logic frozen: CI diff net proves no changes in `src/auth/session.ts`, `useSessionRecovery`, resilience modules.
- [ ] **A3-13** [US3] Onboarding polish: ≤ 4 panels, skip 1-tap + never re-presented, role step drives home routing (extend nets).
- [ ] **A3-14** [US3] select-institution: honest load/error/empty states + retry, 48 dp rows.
- [ ] **A3-15** [US3] Capture sheets: auth set (login/register/forgot/reset/OTP/onboarding/select) × light/dark × font 1.0/2.0 — before/after.
- [ ] **A3-16** [US3] Fresh-context review ≥ 9/10 for the reshaped auth family (reviewer never edits code).

## Phase A4 — Home screens per role

One hero, calm hierarchy, skeletons not spinners.

- [ ] **A4-01** [US4][P] `student` home: exactly one continue/next-step hero (cache-first paint, skeleton==content geometry), ≤ 3 secondary cards, calm hierarchy; per-role capture sheet.
- [ ] **A4-02** [US4][P] `teacher` home: exactly one continue/next-step hero (cache-first paint, skeleton==content geometry), ≤ 3 secondary cards, calm hierarchy; per-role capture sheet.
- [ ] **A4-03** [US4][P] `institution` home: exactly one continue/next-step hero (cache-first paint, skeleton==content geometry), ≤ 3 secondary cards, calm hierarchy; per-role capture sheet.
- [ ] **A4-04** [US4][P] `owner` home: exactly one continue/next-step hero (cache-first paint, skeleton==content geometry), ≤ 3 secondary cards, calm hierarchy; per-role capture sheet.
- [ ] **A4-05** [US4][P] `admin` home: exactly one continue/next-step hero (cache-first paint, skeleton==content geometry), ≤ 3 secondary cards, calm hierarchy; per-role capture sheet.
- [ ] **A4-06** [US4][P] `quality` home: exactly one continue/next-step hero (cache-first paint, skeleton==content geometry), ≤ 3 secondary cards, calm hierarchy; per-role capture sheet.
- [ ] **A4-07** [US4] Hero data contract per role (student: last lesson; teacher: next class + pending reviews; institution: open items; owner: live pulse; admin: queue; quality: board) — honest states only, no fake data.
- [ ] **A4-08** [US4] PTR on all six role homes via `Refreshable` (pattern from alerts board); nets per home.
- [ ] **A4-09** [US4] Tablet/landscape: side rail perfect pass on ≥ 840 dp for all roles (active state, focus, badge counts); master-detail pair #2 `student/courses/[offeringId]`.
- [ ] **A4-10** [US4] Master-detail pair #3: calendar day sheet inline on expanded width (B1-RECHECK proposal) — same `useMasterDetail` law.
- [ ] **A4-11** [US4] Same type/radius/spacing scales as web on every home (web-parity net extension to home compositions).
- [ ] **A4-12** [US4] Capture matrix per role home: 6 roles × light/dark × font 1.0/2.0 × phone/tablet — before/after in PHASES.md.
- [ ] **A4-13** [US4] Fresh-context review ≥ 9/10 for the six homes (oil-ui rubric).

## Phase A5 — Lists & data display

FlashList everywhere; cursor paging; four states honest; memory flat.

- [ ] **A5-01** [US4][P] List surface `student: (tabs)/courses`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-02** [US4][P] List surface `student: catalog`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-03** [US4][P] List surface `student: lectures/[lectureId]`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-04** [US4][P] List surface `student: online-exams`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-05** [US4][P] List surface `student: assignments`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-06** [US4][P] List surface `student: materials`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-07** [US4][P] List surface `student: library`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-08** [US4][P] List surface `student: mooc`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-09** [US4][P] List surface `student: jobs`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-10** [US4][P] List surface `student: social`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-11** [US4][P] List surface `student: schedule`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-12** [US4][P] List surface `student: calendar`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-13** [US4][P] List surface `student: results`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-14** [US4][P] List surface `student: matrix`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-15** [US4][P] List surface `student: messages`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-16** [US4][P] List surface `teacher: attendance`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-17** [US4][P] List surface `teacher: grades`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-18** [US4][P] List surface `teacher: assignments`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-19** [US4][P] List surface `teacher: exams`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-20** [US4][P] List surface `teacher: materials`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-21** [US4][P] List surface `teacher: students`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-22** [US4][P] List surface `teacher: schedule`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-23** [US4][P] List surface `teacher: messages`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-24** [US4][P] List surface `teacher: research-review`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-25** [US4][P] List surface `institution: people`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-26** [US4][P] List surface `institution: positions`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-27** [US4][P] List surface `institution: councils`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-28** [US4][P] List surface `institution: programs`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-29** [US4][P] List surface `institution: facilities`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-30** [US4][P] List surface `institution: research`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-31** [US4][P] List surface `institution: students`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-32** [US4][P] List surface `institution: quality`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-33** [US4][P] List surface `owner: users`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-34** [US4][P] List surface `owner: realtime`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-35** [US4][P] List surface `owner: institutions`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-36** [US4][P] List surface `owner: activity`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-37** [US4][P] List surface `owner: content`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-38** [US4][P] List surface `admin: faculties`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-39** [US4][P] List surface `admin: students`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-40** [US4][P] List surface `admin: teachers`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-41** [US4][P] List surface `admin: reports`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-42** [US4][P] List surface `admin: courses`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-43** [US4][P] List surface `admin: invites`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-44** [US4][P] List surface `admin: bulk-import`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-45** [US4][P] List surface `shared: search`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-46** [US4][P] List surface `shared: community`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-47** [US4][P] List surface `shared: achievements`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-48** [US4][P] List surface `shared: colleges`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-49** [US4][P] List surface `shared: colleges/leaderboard`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-50** [US4][P] List surface `shared: notifications`: FlashList/DataList + stable ID keys + cursor paging via `usePagedList`; skeleton→content no-jump; distinct offline/error/empty; images with placeholder+recyclingKey.
- [ ] **A5-50** [US4] FlatList residual audit: remaining 6 files migrated or justified (law test listing the allowlist).
- [ ] **A5-51** [US4] getItemType/recycling pools on mixed-row lists (attendance, grades, social) — no blank cells.
- [ ] **A5-52** [US4] Retry keeps loaded pages (call-count net on failed page).
- [ ] **A5-53** [US4] Memory-flat long-scroll proof on rig (scroll recording + memory read); recorded before/after.
- [ ] **A5-54** [US4] Overdraw pass on hot lists (overdraw evidence in rig forensics).
- [ ] **A5-55** [US4] Nets: `data.test.tsx` extended (keys, dedupe, bounded rows) + per-surface render nets (authed/poisoned).
- [ ] **A5-56** [US4] Capture sheets: top-10 list screens before/after; scroll frame recordings in artifacts.

## Phase A6 — Navigation

Shallow, role-aware, restorable; deep links mirror the web.

- [ ] **A6-01** [US5] Tab bars: role tab configs (2–5 tabs) navigation-only (no actions) — contract test extension.
- [ ] **A6-02** [US5] Large-title behaviour: `LargeTitleScreen` on top-level stacks per role; collapse/expand verified in capture.
- [ ] **A6-03** [US5] Stack/sheet transitions: one easing family; reduced-motion cross-fades everywhere (existing law net).
- [ ] **A6-04** [US5] Predictive back (Android): `enableOnBackInvokedCallback=true` + predictive-back visuals verified on rig.
- [ ] **A6-05** [US5] Swipe-back (iOS): gesture feel verified in capture iOS leg; no broken custom back handlers.
- [ ] **A6-06** [US5] Deep links: `ulara://` full-route matrix (134 routes) green in rig sweep; web-mirroring law kept.
- [ ] **A6-07** [US5] App links/universal links: assetlinks/apple-app-site-association readiness documented (host config noted as owner item).
- [ ] **A6-08** [US5] No dead ends: every screen has an actionable back/next (static route graph net).
- [ ] **A6-09** [US5] State restoration after process death: selected tab + stack restored (scenario test + soak assertion extension).
- [ ] **A6-10** [US5] Tablet rail: parity with tab semantics (same destinations, badges, focus order) — net on rail config.
- [ ] **A6-11** [US5] Headers: `AppTopBar`/`StackHeader` uniform alertsPath + actions ordering (RTL-correct) across all screens — sweep net.
- [ ] **A6-12** [US5] Not-found: `+not-found` speaks Arabic and offers home return; capture sheet.
- [ ] **A6-13** [US5] Navigation-stability net re-run: tab structure never dismantled.

## Phase A7 — Components & shapes

One kit, one language; every state designed.

- [ ] **A7-01** [US5][P] Component `Button (all states incl. loading, destructive heavy haptic)`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-02** [US5][P] Component `IconButton`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-03** [US5][P] Component `Field`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-04** [US5][P] Component `SecretField`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-05** [US5][P] Component `SelectField`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-06** [US5][P] Component `SearchBar`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-07** [US5][P] Component `Segmented`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-08** [US5][P] Component `ChipGroup`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-09** [US5][P] Component `Card`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-10** [US5][P] Component `Badge`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-11** [US5][P] Component `AppSheet`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-12** [US5][P] Component `ConfirmSheet`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-13** [US5][P] Component `ActionSheet`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-14** [US5][P] Component `FilterSheet`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-15** [US5][P] Component `PickerSheet`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-16** [US5][P] Component `toast (info/success/error)`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-17** [US5][P] Component `Skeleton/SkeletonList`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-18** [US5][P] Component `EmptyState`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-19** [US5][P] Component `ErrorState`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-20** [US5][P] Component `OfflineState`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-21** [US5][P] Component `KpiCard/StatLine`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-22** [US5][P] Component `ProgressBar/RingProgress`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-23** [US5][P] Component `Avatar`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-24** [US5][P] Component `LedgerRow/DataList`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-25** [US5][P] Component `Glyph duotone family (58 defs)`: full state matrix audit (default/pressed/disabled/loading/focus/RTL), 22 px radius + pill language, one elevation system; per-primitive test green; dev-gallery entry current.
- [ ] **A7-26** [US5] Shadow/elevation system: exactly one per platform (design-law net extended for elevation tokens).
- [ ] **A7-27** [US5] Duotone glyphs crisp at every density: rig screenshots at mdpi/hdpi/xhdpi; 2 px stroke law.
- [ ] **A7-28** [US5] dev-gallery covers every primitive state (state-machine skill: all states on one surface) + capture sheet.
- [ ] **A7-29** [US5] Fresh-context review ≥ 9/10 for the reshaped component family.

## Phase A8 — Fonts & typography

Arabic typography floors hold from 1.0 to 2.0.

- [ ] **A8-01** [US2] Font loading: preloaded before paint (A2-05) + no-FOUT net (fonts present before first text snapshot).
- [ ] **A8-02** [US2][P] Weights audit: only weights actually used ship in assets (grep + bundle diff evidence).
- [ ] **A8-03** [US2][P] Leading floors at 100%: rungs pinned (existing law) — re-verified after any type change.
- [ ] **A8-04** [US2][P] Leading floors at 200%: Arabic body never clips diacritics at fontScale 2.0 (fixed-height-text law + capture).
- [ ] **A8-05** [US2] Truncation/wrapping: long Arabic names truncate with one ellipsis at reading-end edge (net on T variants).
- [ ] **A8-06** [US2] Numerals: formatter-only law («٧٨٫٤٪», U+061C stripped) — extend design-law grep to catch bypasses.
- [ ] **A8-07** [US2] Bidi isolates: `isolateLatinRuns`/`BidiText` used everywhere Latin/IDs mix with Arabic (net).
- [ ] **A8-08** [US2] Line-breaking: Arabic breaks at word boundaries; no mid-word breaks at 320 dp.
- [ ] **A8-09** [US2] MonoLabel (Geist Mono) used only for codes/IDs; Arabic never in mono (net).
- [ ] **A8-10** [US2] Capture: typography set (headings, body, numbers, badges) at font 1.0/2.0 × light/dark × phone/tablet.

## Phase A9 — Themes

AA in both themes; insets correct; contrast increased, never broken.

- [ ] **A9-01** [US6] Theme default system (existing) re-verified; light/dark/system switcher behaviour net.
- [ ] **A9-02** [US6] True dark parity: new surfaces dark-tested; `contrast.test.ts` extended to any new pair (AA both themes).
- [ ] **A9-03** [US6] Edge-to-edge: insets consumed on Android 15/16 (statusbar/navbar derivation law + capture).
- [ ] **A9-04** [US6] Increased-contrast support: palette pass at OS increased-contrast setting on rig (no invisible hairlines).
- [ ] **A9-05** [US6] Dynamic type to largest accessibility sizes: 2.0 matrix + spot-checks at largest scale.
- [ ] **A9-06** [US6] StatusBar/navbar derivation on every new surface (theme-aware; net extended).
- [ ] **A9-07** [US6] Dark-mode capture: full quick matrix dark legs before/after.
- [ ] **A9-08** [US6] Token seats: any new app-local seats under `src/brand/` documented in docs/world-class + parity net.

## Phase A10 — Motion, gestures & haptics

Calm, physical, reduced-motion-safe; exams silent.

- [ ] **A10-01** [US6] One easing family documented (`src/motion/presets.ts`) — design-law net pins durations/easings.
- [ ] **A10-02** [US6] Enter/exit kit: shared-element style transitions (reduce-motion-safe) on 3 flagship pairs (course→lecture, exam list→template, message→thread).
- [ ] **A10-03** [US6] Sheet gesture feel: detents + velocity dismiss tuned; confirm-destructive separation law (RTL-mirrored).
- [ ] **A10-04** [US6] Swipe actions on lists (messages/notifications): swipe-to-action with honest undo where destructive.
- [ ] **A10-05** [US6] Haptic grammar: `src/haptics.ts` allowlist re-audit vs HAPTICS-AUDIT (51 call sites mapped; no new kinds).
- [ ] **A10-06** [US6] Exam/assignment silence: haptics+sound no-op net on exam routes (extends exam-runner nets).
- [ ] **A10-07** [US6] PTR arming: honest-state note (RefreshControl has no arm event) — no fake.
- [ ] **A10-08** [US6] 60/120 fps measured: rig scroll recordings on mid-tier profile; dropped frames before/after recorded.
- [ ] **A10-09** [US6] Reduce-motion: every new animation honors the hook (net).
- [ ] **A10-10** [US6] Capture: motion sheets (sheet open/close, swipe, transitions) light/dark.

## Phase A11 — Images, art & store assets

Original art, honest states, heavy assets stay in artifacts.

- [ ] **A11-01** [US6][P] Original onboarding illustrations (room-art family extension; brand plan scenes) — original ULARA art only.
- [ ] **A11-02** [US6][P] Empty-state room art coverage for all `EmptyState` users (manifest audit; mascot ONLY here).
- [ ] **A11-03** [US6][P] Error-state art: neutral system scene (no mascot) — aligned with honesty law.
- [ ] **A11-04** [US6] `expo-image` everywhere: RN Image residual audit (0 remaining or allowlisted), sizes explicit, placeholders, transition ≤ 150 ms.
- [ ] **A11-05** [US6] Placeholder generation: shared GREY_BLURHASH baseline + per-image where cheap; no blank cells while loading.
- [ ] **A11-06** [US6] Splash + icons final pass (A2 assets) consistent with illustration family.
- [ ] **A11-07** [US6] Store screenshot sets from rig: Arabic, light/dark, phone + tablet, per-role hero screens — CI artifacts (NOT committed if heavy).
- [ ] **A11-08** [US6] Art weight: assets within size-gate (WebP q85 law); PNG belt gitignored.
- [ ] **A11-09** [US6] Capture: art sheets (onboarding, empties, errors) light/dark.

## Phase A12 — Platform polish (Android + iOS)

M3 touches where Android, HIG where iOS, identity everywhere.

- [ ] **A12-01** [US7] Material 3 touches: navigation-bar alignment, press feedback via state-layer law, tonal surfaces audit.
- [ ] **A12-02** [US7] Notification channels: correct channels/categories for alert kinds (config audit + doc).
- [ ] **A12-03** [US7] Share sheet: shareable entities (course/material/post) use native share with Arabic subject.
- [ ] **A12-04** [US7] Back gesture: predictive-back tolerance (A6-04) + no custom back traps (net).
- [ ] **A12-05** [US7] Foldables/tablets: posture change (fold/unfold) keeps state on rig tablet profile.
- [ ] **A12-06** [US7] 48 dp: full-screen re-verified after all changes (target-size net is law).
- [ ] **A12-07** [US7] iOS safe areas: every screen consumes insets (mocked-insets net).
- [ ] **A12-08** [US7] iOS context menus: long-press context menus on ≤ 6 flagship surfaces.
- [ ] **A12-09** [US7] Native-feeling sheets: detents + grabber + RTL verified in iOS leg.
- [ ] **A12-10** [US7] Large text: iOS Dynamic Type AX sizes tolerated (capture at max scale).
- [ ] **A12-11** [US7] Tolerance for newer OS visual changes: insets + flexible layouts (no pixel-perfect system-bar assumptions).
- [ ] **A12-12** [US7] Capture: platform-polish set on both platforms.

## Phase A13 — Accessibility & RTL

Arabic screen-reader parity; nets fail CI on any new gap.

- [ ] **A13-01** [US7][P] A11y sweep `student` group: Arabic labels/roles/states on every interactive node; focus order sane; live regions on list/error surfaces; 48 dp; font-2.0 capture.
- [ ] **A13-02** [US7][P] A11y sweep `teacher` group: Arabic labels/roles/states on every interactive node; focus order sane; live regions on list/error surfaces; 48 dp; font-2.0 capture.
- [ ] **A13-03** [US7][P] A11y sweep `institution` group: Arabic labels/roles/states on every interactive node; focus order sane; live regions on list/error surfaces; 48 dp; font-2.0 capture.
- [ ] **A13-04** [US7][P] A11y sweep `owner` group: Arabic labels/roles/states on every interactive node; focus order sane; live regions on list/error surfaces; 48 dp; font-2.0 capture.
- [ ] **A13-05** [US7][P] A11y sweep `admin` group: Arabic labels/roles/states on every interactive node; focus order sane; live regions on list/error surfaces; 48 dp; font-2.0 capture.
- [ ] **A13-06** [US7][P] A11y sweep `quality` group: Arabic labels/roles/states on every interactive node; focus order sane; live regions on list/error surfaces; 48 dp; font-2.0 capture.
- [ ] **A13-07** [US7][P] A11y sweep `shared/public` group: Arabic labels/roles/states on every interactive node; focus order sane; live regions on list/error surfaces; 48 dp; font-2.0 capture.
- [ ] **A13-08** [US7] TalkBack pass on rig: bearer screens (home, course, exam list, messages) navigable with audio only — recording in artifacts.
- [ ] **A13-09** [US7] VoiceOver pass (iOS leg): same set; no unlabeled targets.
- [ ] **A13-10** [US7] RTL mirroring: directional icons mirrored (net + capture), non-directional untouched.
- [ ] **A13-11** [US7] Number/Latin isolation: bidi isolates law net (A8-07) extended to badges/KPIs.
- [ ] **A13-12** [US7] Reduced motion: full-app pass with OS reduce-motion ON (rig leg) — nothing frozen/blank.
- [ ] **A13-13** [US7] Nets raised: any NEW a11y gap class found becomes a failing net.
- [ ] **A13-14** [US7] A11y capture set: TalkBack overlay screenshots per role home.

## Phase A14 — Performance & reliability

Measured, not vibes; soak is the gate.

- [ ] **A14-01** [US7] Startup: TTFD/TTID tracked across phases; lazy boundary per secondary console (institution/owner/admin) verified.
- [ ] **A14-02** [US7] JS thread: no sync work > 100 ms on hot paths (interaction trace on rig; guard net on listed offenders).
- [ ] **A14-03** [US7] Re-renders: TanStack key discipline (scope LAST) audit on hot screens; render-count evidence.
- [ ] **A14-04** [US7] Memory leaks: listeners/subscriptions audit (NetInfo, keyboard, notifications) — leak net + soak memory curve.
- [ ] **A14-05** [US7] ANR-free: soak workflow green (network chaos rounds) — run URL evidence.
- [ ] **A14-06** [US7] Crash-free flows: logcat crash gate green across capture legs.
- [ ] **A14-07** [US7] Offline/poor network: offline leg + slow leg capture — honest banners, no hangs.
- [ ] **A14-08** [US7] Bundle trimming: `analyze-bundle.mjs` top offenders cut ≥ 10% JS bytes vs A0 without removing law tests.
- [ ] **A14-09** [US7] APK/IPA size: recorded before/after (within budget gate; never loosen).
- [ ] **A14-10** [US7] Every number recorded before/after in PHASES.md.

## Phase A15 — Convergence & store readiness

Finish = zero unchecked + Converged + FINAL.md. Merge order is the owner's.

- [ ] **A15-01** [US8] Second full capture census (matrix_set=full) vs A0 — per-group before/after table in CENSUS.md v2.
- [ ] **A15-02** [US8] feature-parity.md rows: closed or honestly logged (no silent drops).
- [ ] **A15-03** [US8] Store-readiness docs: permissions, privacy manifest, screenshots, content-rating checklist — NO submission.
- [ ] **A15-04** [US8] API-REQUESTS.md final review: every requested endpoint listed with the honest state kept.
- [ ] **A15-05** [US8] Fresh-context reviews: all reshaped families ≥ 9/10 (scores recorded in FINAL.md).
- [ ] **A15-06** [US8] `/speckit-analyze` final: zero critical findings (analysis.md updated).
- [ ] **A15-07** [US8] `/speckit-converge`: Converged; converge.md written (implement+converge cycles logged).
- [ ] **A15-08** [US8] tasks.md: ZERO unchecked (every tick has SHA + evidence).
- [ ] **A15-09** [US8] FINAL.md: marker `APP-WORLD-CLASS-FINAL`, head SHA, per-phase before/after numbers, reviewer scores, run URLs (QA APK / unsigned IPA / capture matrix), NOT-done list = empty.
- [ ] **A15-10** [US8] PR marked ready (from draft) with full body: per-phase summary, 5 screens first, scores, run URLs, gates, OWNER-ONLY list, merge-order line.

---

## Cross-phase sweeps (live inside their phases)

- Every new rule introduced in this feature ships a jest net the same phase (constitution A2).
- `bash scripts/brand/zero-trace.sh` before every push (constitution A5).
- Push after every phase; rebase `origin/main` hourly (constitution A7).
