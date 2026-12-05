# STATE — operational protocol for the app/world-class lane

**Purpose**: any session (human or agent) continuing this lane reads this file first. No secrets live anywhere in the repo.

**Last updated**: 2026-12-06 (A1 closed · A2 in progress · anchor fix 03cad89b)

## Where we are (spec-kit sequence)

1. `/speckit-constitution` → `constitution-addendum.md` ✅
2. `/speckit-specify` → `spec.md` ✅ (clarifications §2 = `/speckit-clarify` output, evidence-answered)
3. `/speckit-plan` → `plan.md` + `research.md` ✅
4. `/speckit-checklist` → `checklists/{rtl-a11y,pipeline-readiness,state-coverage}.md` ✅
5. `/speckit-tasks` → `tasks.md` (255 tasks, A0–A15) ✅ — ticking rule: SHA + evidence only
6. `/speckit-analyze` → `analysis.md` ✅ (zero critical)
7. `/speckit-implement` → **IN PROGRESS**: **A0 closed** (baseline runs + numbers recorded) · **A1 essentially closed** (24 of 25 ticked; A1-07/22/23 tick when their proof runs conclude: QA APK 47550400988, capture superseded by 47551857209, IPA 47550406413) · **A2 in progress** (first-launch law net landed `3b1e0c93`; remaining: A2-08 iOS dark/tinted icon plugin, A2-10 20-start p50, A2-12 sheets from run 47551857209)
8. `/speckit-converge` → NOT YET (repeat implement+converge until Converged)

## Key findings so far (do not re-derive)

- **Capture anchor break (fixed `03cad89b`)**: the student home heading = greeting LargeTitle; «أرقامك هذا الفصل» lives in a virtualized SectionBar invisible to Maestro off-screen → ALL login journeys + size passes failed in run 47545940771 while the rig faked SUCCESS. All 8 flows now anchor on `^صباح الخير|^مساء`; combos propagate failure; login journey stays a hard no-retry gate.
- Cold start baseline (pixel_5 emulator, swiftshader): 3,107 ms first cold / 2,438 ms second (A2-10 baseline).
- Baseline artifacts: QA APK 43,727,167 B · IPA 15,745,727 B · QA APK lane 19.4 min · IPA lane 22.7 min.
- Pre-existing main reds (not ours): product-sweep web FAQ overlaps (39da71fe), zero-trace history job.

## Immediate next actions (in order)

1. Watch proof run **47551857209** (anchor fix): journeys must pass; download artifacts; review sheets (oil-ui + impeccable); record role-home sheets + offline/slow legs into PHASES.md; tick A2-12 + A1-07/22/23.
2. **A2-08**: iOS dark/tinted icon variants — config plugin (withDangerousMod → AppIconSet Contents.json + copies); prove via a sidestore dispatch.
3. **A2-10**: 20-start cold p50 from the rig, judgement vs ≤ 2,500 ms.
4. **A3**: auth forms autofill/textContentType matrix + validation-timing/return-key nets + capture sheets.
5. Then A4 → A15 in order; each phase closes per constitution A2 (sheets + numbers + review ≥ 9/10 + nets).
6. Rebase hourly; push rebased state with `--force-with-lease=<ref>:<expected-remote-sha>` (fetch refspec already fixed to track all branches).

## Hard rules digest (full law: `specs/002-app-world-class/constitution-addendum.md`)

- Untouchable: `backend/**`, `api/**`, `apps/mobile/src/api/**`, `frontend/**`, auth/session-refresh/offline-queue/secure-store behaviour + tests, shared `design-tokens.json` (consume as-is), tags/releases (`latest`, `sidestore-latest`, `builds-ledger`, `v1.0.0`), 4 `ANDROID_*` secrets' use, and the protected identity branch (named only in the lane brief — never in tree content).
- `android-apk.yml`: `lane=qa` ONLY. No EAS. No publish. No merges to main. One PR: `app/world-class → main`.
- Identity law + zero-trace (`bash scripts/brand/zero-trace.sh` before push). Tests/gates are law — never loosen.
- Tokens for CI access come from the SESSION environment only; never written into any file, commit, or log.

## Evidence pointers

- Baseline runs: capture 47545940771 · QA APK 47545945236 · IPA 47545949287 (see PHASES.md).
- Census: `apps/mobile/docs/world-class/CENSUS.md` · Benchmark: `BENCHMARK-2.md` · Ledger: `PHASES.md` · Skills: `SKILLS-USED.md` · API asks: `API-REQUESTS.md`.
- Spec artifacts: `specs/002-app-world-class/**`.

## Continuation discipline

- Read `tasks.md` for the next unticked task in phase order; do it; tick with SHA + evidence; push.
- If a task is blocked: different route (tool/technique/sub-agent) or escalate to `OWNER-ONLY.md` — never a silent drop.
- Keep this file's "Where we are" + "Immediate next actions" current on every phase close.
