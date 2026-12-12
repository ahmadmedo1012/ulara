# Ulara native mobile engineering audit

Status: **Coordinator candidate published; final review and device verification open.** Main is unchanged.

## Scope and branches

| Work area | Branch | Review scope |
| --- | --- | --- |
| Coordinator | `agent/instinct-mobile-platform-20261211` | Integration, top-level mobile feedback and web reset, final verification and audit |
| A: Navigation and journeys | `agent/instinct/mobile-navigation` | Expo Router routes and role journeys |
| B: API, authentication and state | `agent/instinct/mobile-api-auth` | Transport, session, hooks and utilities |
| C: Product features | `agent/instinct/mobile-domain-features` | Feature modules |
| D: Design, components and motion | `agent/instinct/mobile-ui-design` | Shared UI, motion, brand and assets |
| E: Tests, build and release | `agent/instinct/mobile-tests-release` | Mobile tests, scripts, manifests and supporting documentation |

The coordinator starts at audit commit `a348816dc13f2ca485386ff7d8093259ff087746`. Its four inherited mobile commits preserve the Student Courses and Dashboard fixes, RTL artwork, header fade and tab selection (`e2285d04`, `56fdbc28`, `51cc03c0`, `4ffcd20e`). At kickoff, current `main` was `4e0b444796d31ab26e285fc6546091ffd3b91542`; a direct PR inherits 31 non-mobile changed files (+269/-154) from the prior audit. Those changes are not part of this mobile assignment; confirm the final PR's scope against the then-current main before submission.

## Review and decision log

- `git ls-files apps/mobile` identifies 505 baseline paths. A: 147; B: 62; C: 41; D: 159; E: 91; coordinator: 5. This is an inventory count, not a completed review or proof of route reachability. Status, dependencies, defects, fixes, tests and gaps will be tracked for every path; unreviewed paths remain explicit.
- **Cold deep-link Back:** controlled Expo Web at 390×680 reproduced five cold-entry detail screens with no useful in-app Back history; all five returned correctly after the same route was entered from inside the app. Protected layout edits remain held pending scope decision. Native hardware Back, gestures and platform-specific cold start remain unverified. Authentication/institution continuation is a separate design decision.
- **Protected changes pending:** `CONTRACTS.md` freezes shared UI and shell, design, transport/shared types, session and utilities, notification hook and named shared routes/layouts. Treat the new named-branch/commit workflow separately from behavioral changes. Only the explicitly approved login packaging change is included. The other scope proposals remain separate. Proposals cover navigation anchors, native text scaling and screen semantics, toast and controlled sheet close, defensive auth generation, offline-cache binding and request compatibility. No gate or threshold changes are proposed.
- **Cross-lane integration:** D's crash fallback adopts a standard typography token. The combined integration removes the two obsolete ErrorBoundary exception entries (sub-12 and size 15) from the design-law allowlist, leaving the scanner, stale-exception assertion and floor in place.
- **Generator note:** the root RnArt generator/template and mobile output diverge. Preserve the existing rendered RTL fix. Root regeneration or template policy is outside the mobile assignment and requires separate coordination.

## Route and feature matrix

The [per-file inventory](MOBILE-ENGINEERING-FILE-INVENTORY-20261211.md) records exact paths, lane, source or runtime status, dependencies, defects/fixes, verification and remaining gaps. The route row is broader than its test examples. Each role has 10 tab spot-checks across compact and expanded Expo Web.

| Route family | Features and relevant seats | Representative evidence | Remaining verification |
| --- | --- | --- | --- |
| Public, entry, institution picker and protected entry | Welcome, sign-in, recover, registration, search and institution choice | Route render and auth-boundary fixtures; Help recovery copy inspected in Expo Web | Real login, OAuth, cold authenticated handoff, scope selection, device launch and guest college null-state recovery |
| Student | Courses and lessons, assignments, schedule, Calendar, research, grades, training | Two tab layouts, cold-linked course fallback, Calendar month-edge fixtures, assignment retry, exam failure return, scoped wire checks | Device back gestures, all detail URLs, live upload/reconnect and longitudinal completion |
| Teacher | Schedule, grading, exams and question bank, materials, research review, alerts | Two tab layouts, Tripoli overnight scheduling, question bank response fixture, grade parsing unit checks | Real grading persistence, institution flow, file provider/viewer behavior and native keyboards |
| Administrator | Faculties, users, registration, controls and alerts | Two tab layouts, status/empty render and paging metadata coverage | Live admin mutation outcomes, cross-role handoffs and device accessibility |
| Quality | Courses, reporting, feedback and notifications | Two tab layouts, embedded notification action inspected and controlled mutation/refetch verified | Device gestures, production reports and full governance journey |
| Owner | Users, system and operational views | Two tab layouts, controlled fallback and paging-metadata cases | Live owner actions and administrative operations |
| Shared features | Messaging, AI, files, progress graphics, help, offline UI and telemetry | Scoped renderer, transport and source checks; progress/error and reduced-motion fixtures | Actual screen reader, push delivery, native audio/file providers and real offline queues |

## Exact local integration references

The local review merge `3f08c6df3d8b900fe79a5cf3e16236ebdfddf91f` preserves all five lane commits listed below as parents. Paired patches are included in that same review merge; the test-only Boot proposal is excluded from its recorded tree. The mobile combination was published on the coordinator branch at `e3078c64d2922580486266ebf10873cab88dba16`, with the separately approved public Help and sign-in cleanup. Main remains unchanged.

| Lane | Exact parent in local review merge |
| --- | --- |
| A | `29ef91682a9371e1e8bef9287fdceca29c7493ce` |
| B | `8499bb5e6841e885f3b0eb5be0061e4026d17c56` |
| C | `b7cb1d1b1b5fd931a568dd8506c42d6e1be60430` |
| D | `17fda5e1a0a02d7c93b7985a97c799cd51e4dfab` |
| E | `f5d2c4019b56c3867c5d5e03bdf4fc3e19eca1c1` |

## Original baseline verification at `a348816d`

| Check | Evidence |
| --- | --- |
| Locked install | Expo SDK 58 / React Native 0.88.1 dependencies installed from the mobile lockfile on Node 22.23.5 |
| Typecheck, API contract, generated API types | Passed independently at the exact starting tree; API parity reported 217 consumed endpoints, none unmatched |
| Expo lint | 0 errors, 83 warnings on the established baseline invocation |
| Tokens, icons, dark splash | Passed; generated assets unchanged |
| Full Jest / fast lane | First local attempt timed out after setup checks, while Jest was running; not a pass |
| Android/iOS exports and bundle budget | Not established in the original baseline run. See later combined receipts below. |
| iOS simulator, Android emulator, physical devices | No verification on this candidate yet |

## Published work and combined verification checkpoint

Lane tips and selected evidence. The tested candidate was published to the coordinator branch at `e3078c64d2922580486266ebf10873cab88dba16`. No PR has been opened or merged at this checkpoint.

| Lane | Tip / candidate | Evidence and limits |
| --- | --- | --- |
| A | `29ef9168` | Lane A confirmed 50/50 Expo Web tab clicks across five roles, five destinations per role and compact/expanded layouts: expected URL and selected state, no page exceptions. Controlled checks additionally cover direct detail recovery and in-app Back, Tripoli calendar/schedule, exam failure and assignment-feed states. A separate six-route fixture matrix passed retry/recovery and empty/unavailable cases. Meeting detail still displays the server UTC timestamp rather than formatting the Tripoli day/time. The tab sweep does not cover every detail, guest/OAuth, emulator or physical-device route. Its replacement 147-row ledger exactly matches A4: 134 route files and 13 layouts, all with path-specific source traces; 44 have targeted lane runtime evidence, 2 have paired-only evidence, and 101 remain source-only. This is not a line-by-line audit, exhaustive journey proof, or device sign-off. The guest college null state is also open. |
| B | `8499bb5e` | 65 paths matched the lane tree. 229 tests passed in 22 scoped suites; 883/1501 source lines instrumented and covered (58.82%), excluding test/generated declarations. Network and file behavior was tested with controlled transports, not production credentials or device storage. |
| C | `f0a4c9ad` on lane; `b7cb1d1b` integrated on coordinator | Candidate ledger matches 48 tracked paths. 161 tests passed in 21 feature suites; 897/1655 scoped lines covered, 757/1617 branches, 252/549 functions. Expo Web confirmed the changed notification action and neutral recovery copy in controlled views. Native and live service behavior remains unverified. |
| D | `17fda5e1` (includes `0c20b455`) | 161 scoped paths matched. 44 generated art wrappers rendered in both themes, 36 colocated test files, 70 other source reviews, 8 image checks and 3 WAV metadata checks. Nine source files had zero measured instrumentation. Expo Web confirmed the crash/retry and progress states and a reduced-motion plan and press case. No hardware, screen-reader or launcher proof. |
| E | `f5d2c401` (includes `78540706` and `3f23e201`) | Scoped script fixtures 5/5 and route render net 134/134. Authenticated net 268/268 in isolation; the E3 isolated cleanup cases passed 314 assertions. The full Jest run was not observed exiting successfully; do not count it as green. 21 of 333 tracked runtime TypeScript candidates lacked instrumentation; default reported entries include helpers. |

The disposable A/B/C/D/E combination and paired Training, question bank and Student Calendar changes passed TypeScript and focused tests. An earlier combination without the updated scanner missed calls routed through paging helpers. With the corrected scanner, B preserves exactly the same 240 method/path identities and 0 are unmatched against 390 backend routes. The Calendar pair uses one additional registered endpoint: 241 consumed and 0 unmatched after both sides applied. This remains a static comparison, not runtime or complete generated-route coverage. Paired dependencies (including the A route and E regression changes, D and E's two obsolete allowlist entries, and A/B contract shapes) must land together. Main and the inherited audit branch were left unchanged.

### Combined verification receipts

These checks used disposable evaluation tree `ee89b41ab34c2f401d9770239e56b9f1cf10e6c6`, built from local combined commit `879ab0af` and one test-only boot teardown proposal. That proposal is not integrated; it leaves production boot and the test assertions unchanged.

- Exact-tree source gates: TypeScript passed; Expo lint reported 0 errors and 80 warnings; static API contract matched 241 consumed methods and paths against 390 registered routes with 0 unmatched; script fixtures passed 5/5; token, icon and splash checks passed; OpenAPI type regeneration was byte-identical. The source-only wrapper reached Jest and was cut off, so it did not return a clean full exit.
- All six deterministic Jest shards exited 0 with 106/106 distinct suites and 2,380/2,380 tests. The first cold monolithic run timed out before a summary. Shards 4 and 6 emitted a one-second open-handle warning before exiting 0. A later monolithic tests-only wrapper also exited 0 with 106 suites and 2,380 tests and no shutdown warning. It correctly reported PARTIAL PASS because it skipped source checks and exports. Neither result is a complete fast lane or a result for an integrated boot change.
- Exact evaluation coverage also completed with natural exit 0: 106 suites and 2,380 tests; 6,845/11,766 lines (58.17%), 4,537/12,281 branches (36.94%), 1,797/4,216 functions and 7,477/13,186 statements. The default instrumenter measured 313 of 333 tracked runtime TypeScript/TSX candidates; 20 had no instrumented entry. Aggregate totals can include supporting files instrumented by the existing settings. The appendix records exact candidate-file counts and gaps; these figures do not measure route, state or device completeness.
- The export-only fast lane exited 0 and reported **PARTIAL PASS**. Android: 7,953,007 bytes. iOS: 7,945,214 bytes. One Hermes chunk per platform, each below the 8 MiB budget. These are Expo exports, not native APK/IPA builds or app runs. This export result does not verify artifact hygiene.
- Device and full release verification are outstanding. No APK/IPA was built or installed by the coordinator. A release-sensitive issue and the artifact checks are tracked separately; no sensitive details belong in public PR notes.

### Final candidate artifact checks

On exact coordinator candidate `e3078c64d2922580486266ebf10873cab88dba16`, flag-off Web, Android and iOS Expo exports passed targeted absence checks for the known removed sign-in strings. The old native control confirmed demo identifiers; a raw substring alone did not establish a full matching access string or runtime inclusion. The new Android and iOS exports remain within the 8 MiB ceiling. These are export checks, not signed or installed builds, a general secrets audit, or proof about earlier releases. The ordinary Web sign-in and Help controls were inspected without submitting a request. Targeted Help and session-boundary Jest passed 6/6. The 2,380-test evaluation receipt above belongs to the earlier disposable tree and did not include the final login cleanup.

## Coordinator feedback review

| Path | Review and dependencies | Defect or change | Tests and uncovered behavior |
| --- | --- | --- | --- |
| `src/haptics.ts` | Reviewed. AsyncStorage preference, React Native platform, Expo haptics engine, global and per-kind throttles | An engine that threw synchronously could escape a call site; keep the cooldown and prevent both synchronous and asynchronous feedback exceptions from affecting the action | `haptics.test.ts`: 100% measured lines, 100% branches in the targeted run. Hardware vibration, system preferences and startup behavior on devices unverified |
| `src/haptics.test.ts` | Reviewed. Mock platform engine, clock and AsyncStorage | Added a regression for a synchronous engine throw and unchanged cooldown | Suite passed 26/26 after the source fix; hardware not inferred |
| `src/sound.ts` | Reviewed. AsyncStorage, React Native platform, audio assets and lazy Expo audio engine | No behavior change. Comments do not all reflect the actual opt-in default; follow the existing tested default rather than changing policy | `sound.test.ts`: 63.44% measured lines. Native player construction, mixer, mute switch and replay unverified |
| `src/sound.test.ts` | Reviewed. Injected engine and clock; AsyncStorage mock | No changes | Suite passed 12/12; coverage applies to logic, not speakers |
| `src/global.css` | Reviewed. Expo Web document reset and theme attribute set by the mobile theme provider | No changes. Static fallback colors/type need first-paint comparison with native theme tokens before changing them | Web first paint, font fallback and browser theme behavior not yet verified |

The feedback coverage run measured 38 tests across the two named suites and collected only `src/haptics.ts` and `src/sound.ts`. No app-wide coverage figure has been established.
