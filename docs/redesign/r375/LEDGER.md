# r375 ledger (remote lane)

- r373 merged into r369 (`4b163eb5`), branch glob typo fixed (`ba0f3d36`).
- `.maestro/smoke-role.yaml`: dev-client launcher connects to Metro by deep link (`41417a33`); the first-run developer menu is dismissed (`a9cea751`); the dev LogBox toast is dismissed before tab taps (`a1f45cdd`).
- `mobile.yml`: the prebuilt smoke job runs when the native build is skipped (`4169fa27`).
- Mobile workflow green with the emulator smoke on all five roles (`a1f45cdd`).
- Promotion: main = `a1f45cdd`, old main kept on the archive branch (the `-identity` branch that is not r369/new-identity) (`770b5896`), see PROMOTION.md.
- NEXT: integrate the web round when `docs/redesign/r376/READY.md` is clean on CI (r305 at 390 and the size gate), then C mobile, D backend, E CI, F releases.
- C1 `3027c8ff`: mastery-path voice in the app (stations, phases, achievements; rank names retired).
- C2: haptics and interface sound default to off; a stored "1" is the only way on (unit tests pin it).
- C numerals: one formatter already exists (`lib/format.ts` `formatNumber`, `latn`, `num`, with tests); the audit of Arabic strings with counts found them all routed through it. Nothing to add.
- C jank: not changed on a guess. REAL-DEVICE-PLAN.md holds the measurement protocol and the keep/revert rule.
- D (additive only): `backend/src/lib/units.ts` (`pctToFraction` 0..1, `msToSeconds`, `toIsoDate`) with unit tests; student dashboard adds `attendanceFraction`, `term.progressFraction`, `progress.avgEnrollmentProgressFraction` and lab-session `progressFraction` beside the old `*Pct` fields (nothing removed or renamed). `docs/api/openapi.json` is derived from `backend/tests/contract/snapshot.json`, which is recorded against a seeded DB; the generator run here lost the zod request schemas (resolver warnings, 7000 lines removed), so the regenerated file was NOT committed. Refresh snapshot + openapi + `api:types` together when a seeded DB run is available.
- F: signed Android APK from main 1c7ab2c4 (run 46285511571) and unsigned iOS IPA (run 46285511584) published; certificate fingerprint and open owner decisions in RELEASES.md.
- C push: Android alerts channel no longer passes the literal sound "default" (expo-notifications 58.1.7 AndroidXNotificationsChannelManager: an absent key means the system default sound; the literal is resolved as a custom resource and logged a dev error). Same sound for users, no dev toast over the tab bar.
- C small phones: the 20-station grid keeps 5 per row down to 160 dp of content width (gap 4 instead of 8; 5 x 18% + 4 gaps no longer exceeds a 320 dp phone with screen padding). 200% font: station labels are digits only, no clipping. Real-device pass in REAL-DEVICE-PLAN.md.
- Parked work recorded: one unapplied change to the layout-shift probe (text capture, 20 lines added, 3 removed) is kept as `docs/redesign/r375/parked/cls-probe-text-capture.patch`. Apply with `git apply` against `docs/redesign/r377/measure/cls-probe.impl.mts` if the probe needs it. Its branch is removed; nothing else on it had unique value.
