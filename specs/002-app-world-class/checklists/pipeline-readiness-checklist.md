# Pipeline Readiness Checklist: 002-app-world-class

**Purpose**: reviewer-owned gate for phase A1 (build pipeline excellence) and every workflow change on the branch.
**Feature**: `specs/002-app-world-class/spec.md` (US1).
**Marker semantics**: `[x]` = criterion reviewed and satisfied at requirements level; implementation ticks live in `tasks.md` with SHA + evidence.

## Determinism
- [ ] All installs lockfile-exact (`npm ci` / `--frozen-lockfile`); no bare `npm install` in any workflow.
- [ ] Gradle, CocoaPods, Metro caches keyed on lockfiles/app.config; cache-hit ratio visible in job summaries.
- [ ] Same commit rebuilds → same artifact bytes for the QA lane (reproducibility notes documented).

## Speed
- [ ] CI minutes measured at A0 baseline and after tuning; number recorded in phase evidence.
- [ ] Lanes skip honestly (paths/filters) rather than fail; fail-fast preflights (`expo-doctor`, config-schema) run before long jobs.

## Observability
- [ ] Job summaries carry APK/IPA/JS bytes, hashes, permissions, target SDKs.
- [ ] Artifact names deterministic (`ulara-qa-apk-<sha>`, IPA name scheme documented).
- [ ] Version/build numbers monotonic, derived from `run_number`, documented; derivation covered by a jest net.

## Safety & honesty
- [ ] Release lane untouched (`lane=qa` only); no publish from branch dispatches; tags/releases/secrets' use untouched.
- [ ] Artifact missing or leg failed = BLOCKED (never fake-pass); failure messages name gate + fix path.
- [ ] R8/proguard and Hermes verified ON in the QA artifact (binary check in summary).
- [ ] Android 16 / API 36 target readiness checked; iOS SDK + privacy manifest + permission strings audited; results in job summary.
- [ ] Flaky steps: bounded step-level retries with distinct failure names (no masking).
- [ ] Size budget gate for APK/IPA/JS present and green (JS ≤ 8 MB law stands or tightens).
