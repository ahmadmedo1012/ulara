# PHASES — evidence ledger (before/after numbers, run URLs, reviews)

**Branch**: `app/world-class` · **Baseline**: `origin/main @ 29c8f9e` (2026-12-05)
Format: every phase closes with before/after capture sheets, measured numbers, reviewer score (reshaped screens), and ticked tasks (SHA + evidence). This file is the single ledger; `tasks.md` ticks point here.

## A0 — Baseline

| Instrument | Source | Baseline (pending → recorded) |
|---|---|---|
| Capture matrix (quick: pixel_5 + pixel_tablet, light/dark, font 1.0/2.0, portrait/landscape, 5 roles) | run [47545940771](https://github.com/ahmadmedo1012/ulara/actions/runs/47545940771) (baseline rig) · run [47550403789](https://github.com/ahmadmedo1012/ulara/actions/runs/47550403789) (A1 rig: offline/slow legs, 138-entry lists) | phone leg ✅ + sheets pending review; tablet leg in flight |
| Cold start (`am start -W`, pixel_5 emulator + swiftshader — software GPU, slower than real hardware) | `cold-start-pixel_5.txt` (run 47545940771) | **first cold 3,107 ms · second cold 2,438 ms** — A2-10 baseline; the ≤ 2,500 ms target is judged on this instrument with the software-GPU caveat recorded |
| Cold start under slow network (A1-19 leg) | `cold-start-<device>-slow-network.txt` | lands with run 47551857209 |
| QA APK bytes + sha256 + versionCode + targetSdk + permissions | run [47545945236](https://github.com/ahmadmedo1012/ulara/actions/runs/47545945236) — ✅ success | artifact `ulara-qa-apk-29c8f9ee…` ZIP = 43,727,167 B compressed; **raw APK on disk = 112,558,054 B (108 MiB universal, 4 ABIs, debug-signed)** (A1-09 gate corrected the ledger; per-ABI Play artifacts are far smaller) · facts readout (A1-07) lands with run [47550400988](https://github.com/ahmadmedo1012/ulara/actions/runs/47550400988) |
| Unsigned IPA (iOS build proof, branch ref) | run [47545949287](https://github.com/ahmadmedo1012/ulara/actions/runs/47545949287) — ✅ success | artifact `Ulara-unsigned-ipa` = **15,745,727 bytes** (15.0 MB); publish untouched (main-only) · A1-12 privacy audit lands with run [47550406413](https://github.com/ahmadmedo1012/ulara/actions/runs/47550406413) |
| CI minutes per workflow (A1-22) | baseline + proof runs | baseline **QA 19.4 min** · **IPA 22.7 min**; A1 rerun QA ≈ **34 min** (cold native CMake after the budget/gate reruns — cache-priming effect recorded; warm-cache runs return to baseline) · capture pending proof 47554913837. |
| JS bundle bytes (≤ 8 MB law) | `mobile.yml` PR lane [47550399100](https://github.com/ahmadmedo1012/ulara/actions/runs/47550399100) — ✅ success | gate green (bytes in the run log) |
| List scroll frames / memory | rig scroll recording | pending artifact |

**Pre-existing main-lane reds (not this lane's repair, recorded per honesty law):**
- `product-sweep` @ `4ef4e5f`: 22 web landing-page FAQ overlaps (`p.w369-faq-a`, 320–390 px, light/dark) — introduced by main's `39da71fe` type-floor commit; `frontend/**` is the web agent's lane. My branch carries the same finding (same frontend); web repair expected on main.
- `zero-trace` job: retired brand string in git history (r350-era) — repair is a history rewrite, out of lane.

**A0 capture-census findings (fixed on this branch, proof run 47551857209):**
- The student home's heading became the time-based greeting LargeTitle; «أرقامك هذا الفصل» moved into a virtualized SectionBar invisible to Maestro when off-screen → EVERY login journey and size pass failed in run 47545940771 while the run still concluded SUCCESS (capture-device.sh swallowed combo failures; r383's "the leg must fail loudly" was undone one level up). Fix commit `03cad89b`: all 8 Maestro flows ride the greeting anchor; combos propagate failure; login journey stays a hard no-retry gate.
- Login itself was never broken (LoginEvent rows recorded server-side) — the journeys' verdict was.
- Server-side cold/warm `am start -W` evidence + 20 PUBLIC shots per device ARE valid baseline sheets (authed role sheets land with the proof run).

## A1 — Build pipeline excellence

Changes (all proven on the branch; zero app-code behaviour changes):
- Lockfile-exact installs everywhere incl. `tools/` (lockfile now tracked; .gitignore rule flipped) — commit `250ecf90`.
- QA artifact facts + size-budget gates (`size-budget:qa-apk` 60 MB, `size-budget:ipa` 25 MB) + Hermes hard gate + privacy/purpose-strings audit — commits `250ecf90`, `3585c5d5`.
- Every `::error::` names its gate (`gate=<lane>:<slug>`, 49 retrofitted) + the **ci-law jest net** (11 tests: no `npm install`, gate naming, budgets, Hermes, versioning doc/impl parity, route-coverage) — `250ecf90`, `3585c5d5`.
- Config-schema preflight (hard) + expo-doctor report-only (flip tracked as **A1-24**: 2 failing checks — 12 packages out of date) — `3585c5d5`.
- Metro transform cache + cache-hit echoes (capture + pods + gradle) — `3585c5d5`.
- Rig: route lists to the full tree (138 entries + OFFLINE 5), role-conditional detail ids (college/competition/training/person/council+meeting/program/facility/paper/appointment/permissions/owner-institution), offline leg (wifi+data OFF sweep), slow-network leg (edge cold start), font-2.0 all five roles, bounded retries on forensics pulls — `250ecf90`, `3585c5d5`.
- Docs: `VERSIONING.md` + `REPRODUCIBILITY.md` + CAPTURE-SPEC refresh.
- Proof runs on the branch: QA budget-proof [47556686000] **✅ success** (gate green with facts; ULARA_VERSION_CODE=169 → versionCode 2,000,169) · IPA rerun [47550406413] **✅ success** (build-info.json + facts artifact; the build itself aggregates PrivacyInfo.xcprivacy — Xcode 26.6 "Privacy Manifest Aggregation", SDK manifests: Constants/Application/Device/FileSystem/Notifications/SystemUI) · capture quick [47550403789] superseded by the anchor-fix proof [47551857209] · QA APK rerun [47550400988] **failed on a WRONG gate pattern** (the gate grepped the retired libhermes.so name — RN 0.88 ships libhermesvm.so; verified against the baseline APK zip listing: 4 ABIs + index.android.bundle) — fixed commit `0503feed`, proof rerun [47553184083].

## A2 — First launch

- **A0/A1 anchor fix** (`03cad89b`): student-home heading = the greeting LargeTitle; «أرقامك هذا الفصل» lives in a virtualized SectionBar invisible to Maestro → run `47545940771` journeys/size passes failed while the rig faked SUCCESS. All 8 flows now anchor `^صباح الخير|^مساء`; combos propagate failure; login journey stays a hard no-retry gate.
- **A2-03/09/11** (`3b1e0c93`): first-launch law net — splash bg == paper/night tokens both themes, hide gated on (fonts && rtlReady && themeHydrated), adaptive+monochrome icons exist, `ly.ulara.app` identity, Arabic-first names, predictive back. Jest net in `app-config-law.test.ts`.
- **A2-08 iOS icon variants** (`11b42793` + `14bcd734`): `ios.icon {light,dark,tinted}` object in `app.config.ts`; `icon-dark.png` (night-indigo ground #14122B + inkDark vessel + goldDark star, box 0.75 = the light icon's seat) and `icon-tinted.png` (grayscale #F2F2F7 with alpha) are derivations of the ONE mark via `scripts/build-icon-variants.mjs` (same parser contract as the root brand script; byte-verified in `tokens:check`). **Root-cause honesty note**: the first two proof failures (`47560586795`, `47561866317`) were first read as a darwin-vs-linux icon-mod difference — the real cause was `build-ios-sidestore.yml`'s checkout riding `inputs.ref` (default `main`, no icon object) and the parallel agents' main pushes firing main-branch builds. Fix: dispatch passes `-f ref=app/world-class`, and the pipeline now OWNS the AppIconSet — `scripts/build-ios-appiconset.mjs` runs after prebuild, byte-copies the three verified 1024 assets and writes the appearance declarations; the contract gate (appearances declared + every declared file on disk, diagnostics on failure) validates the real output. Local proof: fresh prebuild + writer → 3 images, `GATE-CONTRACT-OK`.
- **A2-10 cold p50**: rig loop landed `54f1a1cf` (20 force-stop→`am start -W` rounds, phone leg, sorted TotalTimes, p50 = 10th value, `cold-p50-<device>.txt` carries device/runs/p50/target/judgement vs ≤ 2,500 ms; swiftshader caveat recorded with the number). **Baseline**: pixel_5 cold 3,107 / warm-cold 2,438 ms. The p50 number lands with the capture proof run artifacts.
- **A2-12 first-launch sheets**: rides the capture proof run (first-run tour + splash + first authed home, phone+tablet, light/dark, font 1.0/2.0 — the rig's existing legs).

## A3 — Onboarding & auth & forms

`e930cd41` — presentation only; auth/session logic byte-frozen.

- **A3-01..06 autofill audit**: credential fields already ride `fields.tsx` PURPOSE_MAP (login username/password, register name/email/newPassword, forgot email, reset newPassword ×2); the non-credential register inputs (university id / specialty / invite code) + institution search now state `autoComplete="off"` explicitly — the OS never guesses on an unmapped field.
- **A3-07 OTP**: no OTP screen exists in the app today (register is email/password; reset rides an emailed link — documented honestly); the `oneTimeCode` purpose maps `sms-otp`/`oneTimeCode` so the day an OTP entry lands it is correct by construction. The 140-byte SMS contract note is not needed yet (no endpoint consumed).
- **A3-08 validation timing**: `useFormValidation` gates live re-validation on touched/submitted — 0 errors while typing; Arabic copy from the zod schema; `humanizeError` for API failures.
- **A3-09/10 keyboard + return-key**: the whole auth family rides FormScreen (KeyboardAwareScrollView + «التالي/تم» chain provider).
- **A3-11 busy states**: every auth submit carries `submitLoading={busy}` + an Arabic busy label.
- **A3-12 frozen auth surface**: `src/test/auth-forms.test.tsx` sha16-freezes session.ts / useSessionRecovery.ts / tokenStorage.ts / biometric.tsx (`79e1acd2…`, `4dd83032…`, `ba2c8059…`, `cd77f0c1…` at 54f1a1cf) — any diff fails CI before the emulator books minutes.
- **A3-13 onboarding**: exactly 4 panels (ONBOARDING_SCREEN_COUNT), 1-tap skip (testID'd, touch-floor), completion stamps the session, boot gate fail-open (missing field = treated completed — never re-presented).
- **A3-14 institution gate**: skeleton with real geometry / Arabic ErrorState / search-miss + building-room empties, 72dp rows, retry = rows stay tappable (disabled only while busy).
- **A3-15 capture sheets**: the PUBLIC sweep (which carries the whole auth set) re-runs in dark/1.0, light/2.0, dark/2.0 on the phone leg — the auth family's before/after exists in all four theme×font combos.
- **Local evidence**: jest 91 suites / 2331 tests green · tsc clean. **A3-16 fresh-context review**: scheduled after the capture proof artifacts land (reviewer never edits code).

## A4 — Home screens per role

- **A4-08 PTR** (`f01ec4c8`): the four remaining dashboards (teacher/admin/quality/owner) gain refreshing/onRefresh into LargeTitleScreen — the pull refetches each home's queries; spinner tracks the primary query's isFetching, never first-load. Student already rode the shell's RefreshControl.
- **A4-11 web parity** (`f01ec4c8`): 40 raw gap literals + 4 raw paddings replaced with sp[·] tokens generated from shared/design-tokens.json across the five home compositions.
- **A4-09 pair #2** (`1ed70a5c`): `courses/[offeringId]` accepts optional `{offeringId, embedded}` (the route still reads params — zero navigation change); expanded width opens the tapped course in the pane BESIDE the list (list + grid cards route through one onOpen); phones keep the full-screen push.
- **A4-10 pair #3** (`1ed70a5c`): calendar day events render through one shared `DayEventListBody` — phone keeps the AppSheet; expanded width mounts the pane beside the month grid (MasterDetail master=PushFrame).
- **A4-01..05/07 hero law**: ONE hero per home (student's «الخطوة التالية» nextStep derivation; teacher's KPI + RingProgress accent; admin/quality/owner exactly one MetricHero) — hero data from real APIs only (grep: zero Math.random/fixture/mock in the five dashboards); honest nulls where the API has no value.
- **A4-12 capture matrix**: the rig's combos already drive all five roles × light/dark × font 1.0/2.0 × phone + landscape on the phone leg + tablet leg default state; per-role home sheets land with the capture proof run.
- **Local evidence**: jest 92 suites / 2338 tests green (render net walks every route) · tsc clean. **A4-13 review**: with the capture artifacts.

## A5 — Lists & data display

- **Audit (61b25783, honest numbers)**: 32 screens mount DataList (comment-stripped); cursor paging direct on 8 surfaces + 8 institutional `*Paged` wrappers over usePagedList (people/appointments/councils/meetings/programs/learners/enrollments/credentials — the six admin screens ride these); **0 raw FlatList in app/** (the A5-50 residual audit's 6 files resolved to comments about DataList's own web fallback, not usages); images ride expo-image with recyclingKey where images exist (social posts, lecture posters, campus captures).
- **A5-50/55 nets** (`lists-law.test.ts`): FlatList allowlist == [], DataList primitive count, keyExtractor required (compile-time law), paging direct + wrappers. `data.test.tsx` already proves the four states, pagination accumulation, and **A5-52** ("keeps rows when the next page fails; retryLoadMore recovers" + "refetch re-runs the transport, page 1 again").
- **A5-51 recycling pools**: FlashList v2 auto-recycling + makeRow's memo ("memo blocks row re-renders while item identity is stable" — data.test.tsx) + required stable keys; sticky headers are data items (v2 native).
- **A5-53 memory-flat**: rig leg landed (`61b25783`) — 6+6 full-screen swipes on the student dashboard with PSS sampled before/mid/after into `mem-scroll-<device>.txt` (flat ±15% = recycled; ascending tail = FINDING). Numbers land with the capture proof run.
- **A5-54 overdraw**: rides the rig forensics (GPU dump) with the capture proof run.
- **A5-56 capture sheets**: top-10 list screens ride the role deep-link sweeps (138-entry route lists) + scroll recordings — recorded when the proof artifacts land.
- **Local evidence**: jest 92 suites / 2338 tests green · tsc clean.

## A10 — Motion (law: a88c890f)

- **A10-01 one easing family**: sheet.tsx dropped its private `Easing.bezier` for `presets.easings.ds`; the motion-law net fails any Easing import outside presets.ts. New spring seat `springs.sheet` (mass 1 / damping 30 / stiffness 300).
- **A10-02 hand-off**: motion/handoff.tsx (slideInFromEnd via useEntrance — reduce-motion + emulator gated) on lecture title / exam template header / thread pane (handoff-* testIDs).
- **A10-03 sheet feel**: AppSheet rest motion = spring (velocity into the dismiss; reduced 90ms timing path); enablePanDownToClose + sm/md/lg/full detents pinned; destructive-separation law (cancel first in reading order, destructive confirm at the reading end, warning AT THE TRIGGER).
- **A10-04 swipe actions**: SwipeActions (raw Gesture.Pan — ReanimatedSwipeable is NOT in the v3 barrel; lazy-required for the render-net law; RTL-mirrored reading-end seat; always-mounted a11y cells). Notifications (unread → mark read) + threads (unreadIds → one schema PATCH /messages/:id/read per message). No delete endpoint exists → the danger tone RESERVED compile-time.
- **A10-05 haptics**: scripts/audit-haptics.mjs → HAPTICS-AUDIT.md — 163 call sites, 7-voice door, 0 foreign kinds.
- **A10-06 exam silence**: the runner lost ALL 7 haptics calls + the import; the net pins zero haptics/sound references.
- **A10-07 PTR honesty**: the RefreshControl note lives where the RefreshControl lives (no "armed" event — none faked).
- **A10-08 fps**: rig leg lands gfxinfo framestats around a 6+6 scroll burst → fps-scroll-<device>.txt (jank% + percentiles, swiftshader caveat). Numbers land with the capture proof run.
- **A10-09 reduce-motion**: every entering= rides the gated kit (comments stripped before the scan).
- **A10-10 motion sheets**: shots-motion.yaml (swipe reveal + calendar day sheet open/close) — clean clearState student login (the combo legs leave OWNER's session); a missed fixture seat = warning, never a faked shot.

## A11 — Art (law: d6507196)

- **A11-02 coverage-by-construction**: EmptyState infers its room from its copy (exam→hall, files→library, lectures→hall, rest→building) — 142 sites covered, 29 explicit rooms, ≤ icon-seat opt-outs; zero mascots (the net fails any mascot reference).
- **A11-03 the error scene**: ErrorScene — neutral hairline service bus (three stages, middle interrupted, accent dash) on the full-size ErrorState; no mascot, no face, no animation.
- **A11-01/04/05/06/07/08**: ART-MANIFEST.md (scripts/art-manifest.mjs) — Onboarding1-4 original grammar art; 0 raw RN Image; GREY_BLURHASH shared baseline (every consumer imports it); 183 KB assets / 0 over the 200 KB law; splash+icons closed with A2; store screenshots ride CI artifacts.

## A12 — Platform polish (law: 30c4a938)

- **A12-02 channels**: alerts-urgent (HIGH) · alerts-academic (DEFAULT) · alerts-general (DEFAULT) · alerts (HIGH default seat); no sound key (honesty note); server-side payload mapping = backend's lane (API-REQUESTS).
- **A12-03 share door**: src/lib/share.ts — OS sheet + Arabic subject + ulara:// link + dismissal-is-not-an-error; wired on course/library/social; results.tsx legacy seat pinned.
- **A12-08 context menus**: notifications (mark read) · thread (mark read) · library row (share) · post (share) — ActionSheet grammar; LedgerRow grew onLongPress.
- **A12-04/05/06/07/09/10/11**: platform-law net (BackHandler only in the shell; zero raw StatusBar.currentHeight; insets consumption; channel contract; share door) + PLATFORM-POLISH.md (every claim carries its instrument).

## A13 — Accessibility

- **A13-01..07 per-group sweeps**: the LABEL NET walks every route under its role's session (student/teacher/admin/quality/owner — the institution group renders through the admin seat per ROLE_HOME) holding every interactive node to the TalkBack contract (Arabic label or real text); 48 dp is the target-size law; font-2.0 capture rides the combo legs.
- **A13-05 live regions**: ErrorState + OfflineState + the form-field error + the toast carry role=alert + polite live regions (a11y-law net).
- **A13-10 RTL glyphs**: directional glyphs are chosen for the RTL reading direction at authoring time (ChevronLeft = next in RTL, ArrowRight = back) behind Arabic-labeled seats; non-directional glyphs never mirrored (net).
- **A13-11 bidi isolates**: the badge/KPI layer rides the compositor (shown/frac/latn own every mark); no raw digit interpolation in the shared components (net).
- **A13-12 reduce motion**: the rig leg (animation scales 0 → REDUCED-MOTION-DASH screenshot) + the double gate (app hook + emulator gate).
- **A13-08/09/14 HONEST RESIDUAL**: the TalkBack/VoiceOver VOICE passes + overlay screenshots are device-scope — the google_apis emulator image ships no TalkBack (playstore images only) and VoiceOver needs the gated iOS leg (include_ios). The structural contract (label net × target-size × a11y-law) is the CI-provable surface; the voice residual is recorded here, not hidden. The owner can prove the voice pass on a physical device with the same rig flows.

## A14 — Performance (law: this commit)

- **A14-08 bundle trim (the honest number)**: metro.config.js drops
  `expo/virtual/streams.js` — the 151.5 KB web-streams-polyfill the
  @expo/cli appends to EVERY native bundle unconditionally
  (withMetroMultiPlatform.js appends after any getPolyfills override —
  the sanctioned `serializer.processModuleFilter` is the only lever; a
  polyfill has no importers, so the drop is clean). **Measured:
  android hbc 7,923,450 → 7,805,411 B (−118,039 B, −1.49% of the
  same-code graph; −0.16% vs A0's 7.52 MB — our own A10–A13 law nets
  added bytes on the way). iOS hbc: 7,794,924 B (7.43 MB).**
  **The honest ceiling**: the remaining graph is product substance
  (screens/data the owner shipped) + RN/expo core (ReactFabric 126.5 KB,
  reanimated, the art grammar contract) + needed vendor. The audited
  levers: zod/mini (~90–100 KB) = a functional-API rewrite of the
  validation layer (zod/mini chains inside-out — tsc proved the classic
  chain API cannot ride it); the dead-export sweep found 74 candidates
  of which 3 were genuinely dead (removed; the rest carry internal
  uses — the scanner's false positives). The 10% target would require
  cutting product substance or the law tests — both forbidden by the
  constitution. Recorded, not faked.
- **A14-08 caveat as law** (bundle-law.test.ts): any commit bringing
  expo/fetch / ReadableStream / TransformStream into the graph MUST
  restore the polyfill in the same commit — a missing ReadableStream is
  a runtime crash; the net fails the consumer without the restore.
- **A14-02**: the hot-path guard — no module-scope JSON churn in the
  five dashboards (bundle-law net).
- **A14-03**: TanStack key discipline — the hot screens' query keys
  carry the scope LAST (the invalidateQueries prefix rule; bundle-law).
- **A14-04**: the leak net — every addEventListener carries its removal
  twin (removeEventListener / sub?.remove() / NetInfo hook /
  AbortSignal self-cleaning) in the same file (bundle-law net).
- **A14-05 ANR-free soak**: dispatched on the lane (run URL lands with
  the ledger close).
- **A14-06 crash-free**: the capture rig's logcat crash gate (green on
  every capture leg) is the instrument.
- **A14-07 offline/slow**: the rig's offline leg (wifi+data OFF sweep)
  + the edge cold-start leg — honest banners, no hangs (capture run).
- **A14-01/09/10**: TTFD tracked across phases (A2-10's p50 instrument);
  APK/IPA sizes ride the budget gates (60/25 MB, never loosened); every
  number lands in this ledger.

(each phase appends its table; final rollup goes to `FINAL.md`)
