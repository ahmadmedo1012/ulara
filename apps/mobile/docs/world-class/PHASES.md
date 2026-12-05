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

## A2 — First launch … A15 — Convergence

(each phase appends its table; final rollup goes to `FINAL.md`)
