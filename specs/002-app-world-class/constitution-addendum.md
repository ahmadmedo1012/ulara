# Constitution Addendum — 002-app-world-class

**Status**: Active (this addendum governs the `app/world-class` lane)
**Parent constitution**: `docs/spec-kit/SUMMARY.md` + root `AGENTS.md` + `DESIGN.md` (r393/r374/r376 amendments) + `apps/mobile/docs/DESIGN-MOBILE.md`
**Scope**: the mobile app (`apps/mobile/**`) and its GitHub Actions build pipeline (`.github/workflows/mobile*.yml`, `android-apk.yml`, `build-ios-sidestore.yml` + `apps/mobile/scripts/capture/**`). Nothing else.

This addendum does not replace the parent constitution; it extends it with rules specific to the world-class lane. Where a parent rule and this addendum conflict, the STRICTER rule wins.

## A1. The one-branch law

- All work for this feature lives on `app/world-class`, opened as ONE pull request to `main`.
- Never merge `main` into the branch; rebase only (`git fetch origin && git rebase origin/main`). In conflicts on files this lane does not own (frontend, backend, api, shared design tokens owned by the web lane), take main's side and re-apply the app change elsewhere.
- Never leave the branch red at a push. Never force-push. Never touch `main`, tags (`v1.0.0`), releases (`latest`, `sidestore-latest`, `builds-ledger`), or the 4 `ANDROID_*` secrets' use.
- The `android-apk.yml` release lane is OFF-LIMITS: `lane=qa` only. `build-ios-sidestore.yml` is dispatch-only on this branch ref; it must never publish (it publishes only from main pushes).
- No EAS commands, ever. No publishing.

## A2. The visible-delta law

Every phase (A1–A15) closes only with ALL of:

1. Before/after capture sheets for its target screens, same device/theme/font matrix, produced by the CI rig (`mobile-capture-r366.yml`, `matrix_set=quick` or `full`).
2. Measured numbers where measurable: cold start ms (`cold-start-<device>.txt`), JS bundle bytes, list-scroll dropped frames, memory, APK/IPA size, CI minutes.
3. For reshaped screens: a fresh-context independent review scoring ≥ 9/10 (reviewer never edits the code under review).
4. A jest net (static law test) for every new rule introduced.

Commits without a visible or measured effect are grouped into the phase that needs them. Do not polish what already scores ≥ 9/10; spend where the gap is largest.

## A3. The frozen-contract law

`apps/mobile/docs/CONTRACTS.md` files and rules are law: `src/components/ui/**`, `src/components/shell/**`, `src/design/**`, `src/api/client.ts`, `src/auth/session.ts`, `src/lib/**`, all `_layout.tsx` tab structures. Behaviour or tests of auth/session-refresh/offline-queue/secure-store are untouchable (owner verifies on a real phone). Never touch `backend/**`, `api/**`, Prisma/OpenAPI, `apps/mobile/src/api/**` (generated), `frontend/**`.

- Design tokens: consume `shared/design-tokens.json` as-is. New seats are created app-local under `apps/mobile/src/brand/` and listed in `apps/mobile/docs/world-class/`.
- A screen needing a nonexistent endpoint is written to `apps/mobile/docs/world-class/API-REQUESTS.md` and the screen keeps the honest state the app already has (no fake data).

## A4. The evidence law (spec-kit discipline)

- A task in `tasks.md` is ticked ONLY with its commit SHA and an evidence line (jest output, CI run URL, measured number, capture sheet name). No tick without evidence; no silent drops — a blocked task gets another route (different tool, technique, sub-agent) or is escalated to `OWNER-ONLY.md`.
- `OWNER-ONLY.md` is written BEFORE task generation; owner-only items never appear as open tasks.
- Finished means: zero unchecked tasks, `/speckit-analyze` zero critical, `/speckit-converge` = Converged, `FINAL.md` written with per-phase before/after numbers and run URLs.

## A5. The identity law (inherited, restated for nets)

Warm paper / indigo ink / amber; Baloo Bhaijaan 2 + Readex Pro; 22 px radii; pill buttons; duotone `Glyph` family; academic tone; no game vocabulary; mascot only in empty/error states; exam/assignment screens silent (no haptics, no sound); Arabic-first RTL; numerals only via the one formatter («٧٨٫٤٪»); zero-trace of any private reference (`bash scripts/brand/zero-trace.sh` before every push).

## A6. The pipeline honesty law

- Artifact missing or leg failed = BLOCKED, never fake-passed. Log messages on failure must name the failed gate and the fix path.
- Every workflow change on this branch is proven by a real dispatch on the branch ref (QA APK, unsigned IPA, capture matrix) before the phase closes.
- Version/build numbers are monotonic, derived from `run_number`, documented; artifact names are consistent and carry SHA/size/hash in the job summary.

## A7. The no-idle law (execution style)

CI runs, emulator captures and downloads run in the background; the agent dispatches one and continues with the next task, checking results between tasks (`gh run view --json status,conclusion`). Independent lanes go to sub-agents (per-role-family producers + a fresh-context reviewer who never edits code). Conventional commits (`feat(app)`, `fix(app)`, `ci(app)`), small coherent slices, no scratch files in the repo, heavy evidence stays in CI artifacts. Push after every phase and at least every 30 minutes; rebase on `origin/main` at least hourly.
