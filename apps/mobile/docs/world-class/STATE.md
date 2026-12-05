# STATE — operational protocol for the app/world-class lane

**Purpose**: any session (human or agent) continuing this lane reads this file first. No secrets live anywhere in the repo.

**Last updated**: 2026-12-06 (A0 artifact commit)

## Where we are (spec-kit sequence)

1. `/speckit-constitution` → `constitution-addendum.md` ✅
2. `/speckit-specify` → `spec.md` ✅ (clarifications §2 = `/speckit-clarify` output, evidence-answered)
3. `/speckit-plan` → `plan.md` + `research.md` ✅
4. `/speckit-checklist` → `checklists/{rtl-a11y,pipeline-readiness,state-coverage}.md` ✅
5. `/speckit-tasks` → `tasks.md` (254 tasks, A0–A15) ✅ — ticking rule: SHA + evidence only
6. `/speckit-analyze` → `analysis.md` ✅ (zero critical)
7. `/speckit-implement` → **IN PROGRESS**: A0 closure (baseline runs pending artifacts) → then A1 → A15
8. `/speckit-converge` → NOT YET (repeat implement+converge until Converged)

## Immediate next actions (in order)

1. Pull baseline capture artifacts (`gh run download 47545940771`), review sheets per the oil-ui rubric + impeccable method; record cold-start + numbers into `apps/mobile/docs/world-class/PHASES.md` A0 table; tick A0-04/05/06/07 with run URLs + numbers.
2. Implement A1 (pipeline) per `tasks.md` A1-01..23; every workflow change proven by dispatch on `app/world-class` (never release lane); tick with SHA + run URL.
3. Proceed A2 → A15 in order; each phase closes per constitution addendum A2 (sheets + numbers + review ≥ 9/10 + nets).
4. Rebase on `origin/main` hourly (`git fetch origin && git rebase origin/main`; conflicts in non-app files → take main's side).
5. Push at least every 30 minutes. Never force-push. Never merge main into the branch.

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
