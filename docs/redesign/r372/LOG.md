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
  `evidence/04-api-base/picker-production-data.png`.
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
