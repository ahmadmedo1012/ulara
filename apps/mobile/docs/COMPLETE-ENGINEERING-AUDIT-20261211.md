# Ulara native mobile engineering audit

Status: **In progress.** Review, integration and device verification are independent milestones. No release or deployment is authorized by this document.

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
- **Protected changes pending:** `CONTRACTS.md` freezes shared UI and shell, design, transport/shared types, session and utilities, notification hook and named shared routes/layouts. Treat the new named-branch/commit workflow separately from behavioral changes. Review one scope exception before editing protected files. Proposals cover navigation anchors, native text scaling and screen semantics, toast and controlled sheet close, defensive auth generation, offline-cache binding and request compatibility. No gate or threshold changes are proposed.
- **Cross-lane integration:** D's crash fallback adopts a standard typography token. E must remove the two obsolete ErrorBoundary exception entries (sub-12 and size 15) from the design-law allowlist in the same verified integration. Preserve the scanner, stale-exception assertion and floor. Test the combined tree before either lands on the coordinator.
- **Generator note:** the root RnArt generator/template and mobile output diverge. Preserve the existing rendered RTL fix. Root regeneration or template policy is outside the mobile assignment and requires separate coordination.

## Baseline verification

| Check | Evidence |
| --- | --- |
| Locked install | Expo SDK 58 / React Native 0.88.1 dependencies installed from the mobile lockfile on Node 22.23.5 |
| Typecheck, API contract, generated API types | Passed independently at the exact starting tree; API parity reported 217 consumed endpoints, none unmatched |
| Expo lint | 0 errors, 83 warnings on the established baseline invocation |
| Tokens, icons, dark splash | Passed; generated assets unchanged |
| Full Jest / fast lane | First local attempt timed out after setup checks, while Jest was running; not a pass |
| Android/iOS exports and bundle budget | Pending; export is not an installed build |
| iOS simulator, Android emulator, physical devices | No verification on this candidate yet |

## Coordinator feedback review

| Path | Review and dependencies | Defect or change | Tests and uncovered behavior |
| --- | --- | --- | --- |
| `src/haptics.ts` | Reviewed. AsyncStorage preference, React Native platform, Expo haptics engine, global and per-kind throttles | An engine that threw synchronously could escape a call site; keep the cooldown and prevent both synchronous and asynchronous feedback exceptions from affecting the action | `haptics.test.ts`: 100% measured lines, 100% branches in the targeted run. Hardware vibration, system preferences and startup behavior on devices unverified |
| `src/haptics.test.ts` | Reviewed. Mock platform engine, clock and AsyncStorage | Added a regression for a synchronous engine throw and unchanged cooldown | Suite passed 26/26 after the source fix; hardware not inferred |
| `src/sound.ts` | Reviewed. AsyncStorage, React Native platform, audio assets and lazy Expo audio engine | No behavior change. Comments do not all reflect the actual opt-in default; follow the existing tested default rather than changing policy | `sound.test.ts`: 63.44% measured lines. Native player construction, mixer, mute switch and replay unverified |
| `src/sound.test.ts` | Reviewed. Injected engine and clock; AsyncStorage mock | No changes | Suite passed 12/12; coverage applies to logic, not speakers |
| `src/global.css` | Reviewed. Expo Web document reset and theme attribute set by the mobile theme provider | No changes. Static fallback colors/type need first-paint comparison with native theme tokens before changing them | Web first paint, font fallback and browser theme behavior not yet verified |

The feedback coverage run measured 38 tests across the two named suites and collected only `src/haptics.ts` and `src/sound.ts`. No app-wide coverage figure has been established.
