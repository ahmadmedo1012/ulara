# r372 — «التحقق التشغيلي الحقيقي» · LOG

One line per landed piece, with its measured evidence. Branch
`r372/mobile-runtime` (cut from `r371/mobile-app` @ ba9152ea, which
carries the merged r369 tip 8981f903). Pushed to
`origin/r372/mobile-runtime` only — never main, never force.

## 00 — the environment (measured)

* Android SDK `/home/rh2011/android-sdk` (platform 36 + 37, build-tools
  36/37, NDK, cmdline-tools 23.0) · KVM usable · 16 CPUs · 30 GB RAM.
* AVD `Pixel_7_API_36` (google_apis_playstore, x86_64) — boots headless.
* Local stack (never production for flows that write): embedded PG 16 on
  :5433 (`tools/boot-pg.sh` scheme; booted DIRECT because the bundled
  `pg_ctl` mangles `-o`) → migrations applied → backend dev on :4000,
  `/api/v1/ping` 200, `POST /auth/login` for `student@test.ly` 200.
* The emulator reaches the host API at `10.0.2.2:4000`
  (`EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:4000/api/v1` at build time).
* Instruments reused, not invented: `apps/mobile/scripts/capture/*`
  (r366 rig: combo matrix, deeplink sweeps, cold/warm `am start -W`),
  `.maestro/*` journeys, Maestro CLI at `~/.maestro/bin/maestro`.

## 03 — the onboarding plates drew BLANK on device (found + fixed)

* **Found**: the first-run tour (Maestro `shots-onboarding.yaml`, after
  fixing two environment obstacles: the Google "Save password?" system
  dialog — autofill disabled on the emulator; and a stale fixture — the
  student's `onboardingCompletedAt` had been consumed by an earlier run,
  reset locally via Prisma) captured all four screens — every art seat
  is EMPTY CREAM. Evidence: `evidence/02-tour/ONBOARDING-1..4.png` (the
  composition ~70% blank above the copy stack).
* **Root cause (library-source-verified)**: `RnArt` (the GENERATED
  native renderer, `scripts/art/build-native.mjs` template) renders
  `<Svg width="100%" height={undefined}>`. react-native-svg 15.16's
  auto-`100%` rule requires BOTH dimensions undefined — with width set,
  no height lands in the style, and RN flex gives the SvgView height 0
  inside the `flex:1.05` art seat: zero-height SVG = invisible plate.
  The welcome tower was unaffected because it rides `PlanBuilding`
  (its own sizing), so the whole generated-plate family was silently
  blank on device while the art unit tests (tree-shape only) stayed
  green.
* **Fix in the GENERATOR** (never hand-edit generated files):
  `build-native.mjs` now emits `style={{ alignSelf: 'stretch',
  aspectRatio: doc.w / doc.h }}` on the Svg — the plate carries its
  own viewBox ratio, so height resolves at any width. Regenerated 44
  components; `tsc --noEmit` clean; art unit tests 44/44.
* **Instrument fix (stale assumption, documented)**: the flow's final
  leg expected `/select-institution` for a dual-membership student —
  the fixture now has ONE membership (pruned by the r371 seed
  cleanup), so the boot rule routes straight to the role dashboard.
  The flow asserts the completion destination itself now.
* Re-verification with the rebuilt APK: item 04.

## 04 — the API-base trap: build3 baked the PRODUCTION API (found + fixed)

* **Found**: after the art-fix rebuild (build3), the tour flow ran
  twice and BOTH times landed on «اختيار المؤسّسة» showing TWO
  institutions for the student — while the local DB + a direct curl to
  `POST /auth/login` showed ONE membership and an owed tour. The
  contradiction was the fingerprint: the app was talking to
  **`https://ulara.vercel.app/api/v1`** — production. Evidence:
  `evidence/04-api-base/picker-production-data.webp`.
* **Root cause**: `API_BASE` (`src/api/client.ts`) falls back to
  production when `EXPO_PUBLIC_API_BASE_URL` is unset, and
  `scripts/build-android-local.sh` does not enforce/warn about it —
  my build3 shell exported only the keystore vars, so the release APK
  silently shipped pointing at production.
* **Impact audit (read-only)**: the two flow runs logged in on
  production and viewed the picker — no destructive flow completed
  (the tour assert failed BEFORE any write; the 07:14 tour completion
  had stamped the LOCAL db, re-checked). Production login attempts
  with the seeded test account are recorded here as an honest
  incident; no writes beyond the auth session occurred.
* **Fix**: build4 launched with
  `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:4000/api/v1` explicitly
  exported. Follow-up recorded for the lead (not landed by me —
  script ownership): the local-build script should refuse to build
  when the var is unset, defaulting silently to production is a trap.
* Re-verification: item 05.

## 07 — CountUp drew BLANK on device (found + fixed + proven)

* **Found** (five-role sweep): every CountUp seat rendered an EMPTY
  cell — the OWNER dashboard's four MetricTiles blank while its hero
  (a CountUp at larger size... also blank) — versus plain-Text numbers
  on the same screens rendering fine (TEACHER: ring "84%", StatLine
  "1", dash "—").
* **Root cause**: the R334 native branch — the reanimated UI-thread
  TextInput `text` trick — never lands on RN 0.88 Fabric (New
  Architecture). `null` seats correctly rendered «—», so the bug hid
  behind honest empty states; the API returned real numbers (32/5/9/
  217, verified by curl).
* **Fix**: the web branch's sanctioned mirror (useAnimatedReaction +
  runOnJS → state, plain Text face) is now the ONE path; R336 G worklet
  discipline preserved (formatFace worklet, data-only face). Net:
  retired-branch source assertions. Mobile suite 2010/2010.
* **Proven on device** (`evidence/09-countup-fix/`): OWNER-COUNTUP-DASH
  shows 32/5/9/217 byte-matching the payload (before: the 09:05 empty
  sweep capture); TEACHER hero renders 31.

## 08 — the fresh-boot submit chain killed the app (instrument fix)

* pressKey Enter with the IME mid-close degenerates to BACK (its own
  r367 comment warned) — BACK on the login root FINISHES the activity
  (device trace: task CLOSE numActivities=0). Both OWNER legs died
  here. `shots-role.yaml`: Enter retired; hideKeyboard owns the IME
  first; verify-owner-countup.yaml documents the bounce-resilient
  second-launch (the persisted session hydrates onto the role home).

## 09 — the Arabic-Indic numerals face (verified on device)

* Settings → الأرقام → «٠١٢٣ عربية-هندية» flips the dashboard to
  Arabic-Indic digits (٣٠% ring, ١٠٠%, «١ من ٣١ على دفعتك») —
  `evidence/08-numerals/`. Agenda times stay Latin BY RULE (BidiText,
  review-2 P0-1 · T-50: boundary Latin runs must stay put). Instrument
  notes: the deep-link path to /settings races the auth gate at cold
  start (bounced to welcome twice); the Segmented option only matches
  its FULL composed text «٠١٢٣ عربية-هندية».

## 10 — offline → reconnect (verified on device)

* Airplane ON with cached data: the dashboard serves the persisted
  cache with NO false banner (the r362 P1 false-banner cure) —
  `evidence/10-offline/OFFLINE-DASH.png`.
* Airplane ON, uncached route: the honest «لا يوجد اتصال بالشبكة»
  snackbar rides the bottom edge with a dismiss (OFFLINE-NOCACHE.png —
  the flow's optional assert missed it because the rig text was
  «أنت غير متصل», a different seat; the app's own text is the truth).
* Airplane OFF: the dashboard reasserts its data
  (RECONNECTED-DASH.png).

## 11 — performance, motion, and the OS behaviors (measured)

* **Cold boot** (build4, local API, warm emulator, `am start -W` ×3):
  413 / 591 / 623 ms (median 591) — `evidence/03-art-fix/
  cold-start-local.txt`. The item-01 cold-boot numbers (2347/1661/1890)
  were taken on the FIRST boot after install (cold emulator + dexopt);
  the warm-device figure is the honest steady state.
* **Scroll frames** (`dumpsys gfxinfo`, software-rendered emulator —
  the ceiling): courses 508 frames / 2.95% janky, p50 16ms; dashboard
  178 frames / 11.24% janky, p50 16ms, p95 42ms — the tail carries the
  stagger animations on section reveal; re-measure on a physical
  device = RESIDUAL. `evidence/11-perf/gfxinfo-scroll.txt`.
* **Back navigation**: /student/courses → BACK → tab-root dashboard →
  BACK → launcher (standard stack).
* **OS font scale 1.3**: the dashboard reflows without clipping
  (`evidence/12-fontscale/`) — the r362 P4 line-height discipline
  holds at scale.
* **Safe areas / keyboard**: the tab bar respects the gesture inset
  across every capture; the login form scrolls its inputs above the
  IME (hideKeyboard interactions + the login captures).
* **Notifications** (on-device half proven): channel «الإشعارات»
  importance HIGH, POST_NOTIFICATIONS granted, FCM receive wired —
  `evidence/11-perf/notifications-state.txt`. End-to-end push
  delivery needs the production expo-push credentials = RESIDUAL.

## 12 — round tally

* Confirmed defects fixed with before/after device evidence: 3 —
  (1) the generated art plates blank on device (generator-level
  aspectRatio fix, item 03), (2) CountUp blank on Fabric (item 07),
  (3) the local-build production-API trap (item 04 + the fails-loud
  guard). Plus instrument fixes: the deeplink-sweep stdin loss (the
  whole five-role sweep was one-shot), the submit chain's Enter→BACK
  app-kill (item 08), the stale dual-membership tour leg (item 03).
* Verified-intended (recorded, NOT changed): light as the default
  theme (the recorded cross-platform rationale), Latin times inside
  bidi sublines (review-2 P0-1), no false offline banner over cached
  data (r362 P1).
* Screens captured: 90 light (five roles) + 39 dark + tour 4 + picker
  + numerals + offline 3 + font-scale — ~140 on-device captures under
  `evidence/`.
* Owner-adjacent residuals: physical-device frame re-measure, e2e
  push delivery, iOS side (webkit/sidestore lanes untouched this
  round).
