# Ulara mobile engineering audit, nextwave

**Checkpoint, December 11, 2026.** The continuation starts from the verified source and export baseline. The phase-two feature integration preserves the exact tested content and both lane histories. The single-command fast lane, Expo package alignment and native verification remain open. No nextwave PR, release or deployment at this checkpoint.

## Exact scope and lineage

- Continuation: `agent/instinct-mobile-nextwave-20261211` at [`ce7391b02b5bc6d2cb45d376906edaf184c2616c`](https://github.com/ahmadmedo1012/ulara/commit/ce7391b02b5bc6d2cb45d376906edaf184c2616c), tree `643a35cd741c3039aac5ef1b8dd9dffe068942cb`.
- Direct parents: prior coordinator `06be95e2405e7e99a8c5adc4e4b3da41ab328276`; visual lane `af5c9e31845db9c74f3d984b539f47307e3f2efc`; runtime lane `cfbe026f51e25b161cb4a04607fe9c3fb1778882`. Visual changes only await both test teardown promises. Runtime adds the direct `expo-asset ~58.0.21` dependency and lock root declaration; the same version was already present transitively.
- Prior draft [PR #127](https://github.com/ahmadmedo1012/ulara/pull/127) remains separate. Its five lane tips below are already ancestors of `06be95e2`, with zero unique commits against it. Of their 68 distinct changed paths, 61 are byte-identical there and seven have later reviewed changes. No lane replay.
- Main checked at `4e0b444796d31ab26e285fc6546091ffd3b91542`; untouched. At the checkpoint main was zero commits ahead and 61 behind the continuation. The comparison contains 100 changed mobile paths and 31 inherited non-mobile changes. The nextwave baseline delta from `06be95e2` is three mobile files only. Recheck all counts and the live base/head before any new PR.

| Prior lane | Verified tip |
| --- | --- |
| Navigation | `29ef91682a9371e1e8bef9287fdceca29c7493ce` |
| API and auth | `8499bb5e6841e885f3b0eb5be0061e4026d17c56` |
| Product features | `f0a4c9ad2a4bca8a6cee3f3a202ea15b050226b3` |
| Design and UI | `17fda5e1a0a02d7c93b7985a97c799cd51e4dfab` |
| Tests and release | `f5d2c4019b56c3867c5d5e03bdf4fc3e19eca1c1` |

## Exact baseline receipts

| Check | Result for `643a35cd` | Does not establish |
| --- | --- | --- |
| TypeScript and lint | TypeScript exit 0; lint exit 0 with 80 warnings | Native compilation or warning-free code |
| Static API contract | 241 recognized request signatures, 390 registered, zero unmatched; generator exit 0 with a byte-identical schema | Response envelope, permission, paging or live backend parity |
| Verification scripts and generated brand assets | Script fixtures 5/5; tokens, launcher icons and dark splash pass | Actual launcher, cold boot or contrast on hardware |
| Jest | Six independent shards exited 0 naturally, 106 distinct suites and 2,380 tests. Shards 4 and 6 printed the one-second warning | Uninterrupted monolithic Jest, production journeys, or new coverage percentages |
| Android and iOS exports | Export-only wrapper exit 0, partial pass: 7,960,837 bytes Android and 7,952,624 bytes iOS; one Hermes chunk each below 8,388,608 bytes | Gradle/Xcode compilation, signing, permissions, installation, app runtime |
| Expo Doctor | Exit 1; 19/20 after the direct Expo Asset peer, up from 18/20. SDK dependency check still fails | Full SDK alignment |
| Full fast lane | An uninterrupted aggregate exit was not observed; timed-out full run stopped in Jest. Independent receipts above are not a full wrapper pass | Complete one-command green verdict |

## Phase-two publication and verification

Feature integration `057fa66a320f1da7788f18de2fc5fdbbae07a9f5` incorporates visual merge `cefb5bda46221f450952f51beda8c9705452fae4` and runtime merge `830933103074ced0b0f8772d7afe7fbc87bd9053` without replay. The integration retains baseline `ce7391b0` as its first parent. Its tree matches the tested union `c1d263a20a6d29686f91828cf2b9dad6646a3ce3` exactly. The audit adds only documentation.

- Visual lane published ordinary meeting, college detail and PDF route work as [`ce2db87b`](https://github.com/ahmadmedo1012/ulara/commit/ce2db87bc4d6b051248118dc3c24f73f817c3cd5). Five independent focused suites exited naturally at 49/49. The corrected leaderboard pair advanced this lane to [`32e17bf6`](https://github.com/ahmadmedo1012/ulara/commit/32e17bf66cb812de96d9621780bf45d29358a594) and preserved both the ordinary visual milestone and the exact runtime decoder `27e0c0f6`. No unsupported demo or seasonal claim remains in the leaderboard.
- Runtime lane published [`83093310`](https://github.com/ahmadmedo1012/ulara/commit/830933103074ced0b0f8772d7afe7fbc87bd9053) with two direct parents, the engine-only milestone `c7a0cfcf` and Messages `b4114777`. Exact tree `6b0fe4e29fd1dea961c6fae056a0afced3bff21a` passed TypeScript, 9/9 independent renderer/cursor tests, 5/5 source verification fixtures and the 241/390/0 static check. No message was sent.
- The initial combined feature tree `73e10dc28ee6a42020f9e25afaff40ccb9544399` passed TypeScript and 30/30 tests in six focused suites. The corrected pair and runtime lane then combined in `30ae1450878960f5452a1c81354c5a9fe55566fb`, with TypeScript exit 0, 9/9 paired leaderboard tests, and Expo Web export exit 0. Static check: 242 recognized calls, 390 routes, zero unmatched; the only recognized signature added is `GET /colleges/leaderboard`, already present in app and backend before the prior call syntax could be recognized.
- Seven isolated browser cases at 390×800 dark or 1280×800 light on the corrected pair were inspected. Meeting UTC crosses to the next Tripoli day. Guest college Back with no history returns to the directory, and empty departments remain distinct from unavailable. Leaderboard malformed response retries to supplied ranks 1/1/3 and XP 42/42/0; a valid empty table has no fabricated results. Messages retains loaded bubbles while retrying a failed global cursor page. The retry height was 49px at both widths. The compact thread scrolled 73px to reveal the complete long Arabic bubble without moving the composer. All external and non-GET browser fixture requests were blocked.
- Council `09dac4fd` and Facility `1f4c72f1`, only one normal route and one presentation test each, were checked together with the published lanes at disposable tree `c1d263a20a6d29686f91828cf2b9dad6646a3ce3`. Independent focused suites: 30/30 total, TypeScript and Web export exit 0. The visual lane's independent broad renderer receipt is 427/427 across eight suites. A 390×800 browser window scrolled the 25-person controlled Council roster, reached first-page error and honest empty on retry, then verified a separate failed page 2 retained visible existing rows and retried to meeting 21 while the top bar stayed fixed. Facility pixels distinguished Tripoli record display from device-local booking entry. Reservation and maintenance dates crossed the correct Tripoli date; input conversion was unmodified; no form was submitted.

PDF abort, retry and file ownership rely on renderer and transport fixtures. Browser tests do not prove native viewer, sharing, transfer timing on hardware, real pull-to-refresh, software keyboard, hardware Back or assistive technology. These phase-two checks do not replace a full fast lane, all-platform exports for the final tree, or an installed build.

## Inventory and route, feature, API and assertion matrix

`git ls-tree` returned 527 exact mobile paths: 296 in `src`, 147 in `app`, 27 scripts, 19 Maestro files, 16 docs, 11 assets, and 11 root mobile files. Extracting the 527 paths in the [prior exact inventory](MOBILE-ENGINEERING-FILE-INVENTORY-20261211.md) produced no missing, added or duplicated paths against `ce7391b0`. Its row notes and evaluation coverage retain their original commit scope. The three changed files and their new receipts are in the baseline table above. The old 58.17% line and 36.94% branch results belong to the earlier disposable tree `ee89b41a`; no new baseline coverage percentage is claimed.

The [exact path ledger](INSTINCT-MOBILE-TRACKED-FILES-20261211.tsv) and the [joined route source index](INSTINCT-MOBILE-ROUTE-EVIDENCE-20261211.tsv) are fixed to the baseline; assess later changed and added paths separately. The route index separates 134 screens from 13 layouts. Directory counts for the screens: 31 shared/public candidates, 30 Student, 20 Institution, 19 Teacher, 14 Owner, 12 Admin and 8 Quality. These are file classifications, not authorization or user journey counts. Shared routes may require a session, and Institution routes can depend on capabilities. Endpoint lists at module scope can include unused methods for a particular screen; a test import or mock is not an assertion count.

| Screen family | Representative route and feature | Confirmed request or transport fixture | Specific evidence and limits |
| --- | --- | --- | --- |
| Public/entry | `app/colleges/leaderboard.tsx`, college rankings | `GET /colleges/leaderboard`; backend returns `data.colleges` with `totalXp` and `ranks.totalXp` | Baseline caller mismatch; candidate transport tests preserve tied ranks and genuine zero, distinguish empty from malformed, and propagate service errors. Corrected pair verified on the visual lane and in disposable fixtures, not a live dataset. |
| Student | `app/student/calendar.tsx`, date-window calendar | `GET /me/calendar` | `studentCalendar.test.ts` asserts exact inclusive window, all four collections, and empty versus validation failure; `calendar-grid.test.ts` checks date-grid logic. Device time, native gestures and a live schedule are not measured. |
| Teacher | `app/teacher/(tabs)/schedule.tsx`, schedule and timing | `GET /teacher/me/offerings` via `useTeacherOfferings` | Prior lane exercised Tripoli overnight scheduling with controlled data. Native date pickers, keyboards, and real persistence are unverified. |
| Admin | `app/admin/(tabs)/students.tsx`, student roster and paging | `GET /admin/users` via `getPaged`; module endpoint is source evidence | `pagination.test.ts` verifies selected wire envelopes and metadata. No claim of production permissions, mutations, or scroll-position retention. |
| Quality | Alerts board, refresh and cursor handling | `GET /quality/alerts` | `qualityAlerts.test.ts` checks nested rows, next cursor, legacy shapes and starting cursor; `alerts-refresh.test.tsx` checks a `RefreshControl`. Does not prove real sync or an AT announcement. |
| Owner | Owner user and system views | `GET /owner/users` via `getPaged`; system and settings are separate calls | Paging metadata fixture and controlled route nets. No real owner actions or role escalation checks were performed. |
| Institution | `app/institution/councils/[id]/meetings/[meetingId].tsx`, meeting detail and minutes | `GET /governance/meetings/:id` | `institutional.test.ts` asserts the `minutes` array shape; baseline renders an unformatted timestamp. Nextwave fixture confirms Tripoli display; native Back remains separate. |
| Shared features | Notifications, messaging, training, offline UI, shared shell | `GET /notifications`, `GET /messages`, training public and scoped reads | Cursor, notification and Training renderer fixtures assert selected shapes and interactions. Static association and renderer output do not establish everyday journeys, real push, or offline replay. |

## Toolchain and native risk

- Exact baseline software: Node 22.23.5, Expo 58.1.1, React Native 0.88.1, Expo Router 58.0.34, React 19.3.1, TypeScript 6.0.3 and jest-expo 58.0.16. The [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0) lists Node 22.13.x minimum on the Node 22 line, and platform toolchain requirements independently of the app's package install. The local lockfile's nonoptional engine metadata accepts 22.13.0 and the actually used 22.23.5. Checked CI files select Node 22. The continuation baseline mobile manifest declares `>=20`. Runtime lane milestone [`c7a0cfcf`](https://github.com/ahmadmedo1012/ulara/commit/c7a0cfcf7331b48f574d7639b6ec070106ae5d5f) corrects that to `^22.13.0` in the mobile manifest, lock root and two docs. Parsed comparison confirms no dependency movement. The milestone is published on the runtime lane and was included in disposable combined checks.
- Doctor's recommendation set includes the Expo patch and 14 package mismatches. The installed SDK map and the latest 58.1.2 SDK map have different expectations. Treat React/React Native/DOM, Reanimated/Worklets, navigation/keyboard/safe areas, and Expo modules as reviewed compatibility groups, not a blanket `expo install --fix`. Keep peer and engine-only changes separate from any package or bridge change. Do not waive the check using exclusions.
- Mobile configuration sets the Android package and iOS identifier to `ly.ulara.app`. Expo plugins configure secure storage, notifications, Android navigation-bar contrast, document picking with iCloud disabled, video and localized Face ID. These are source declarations, not generated Android permissions, iOS entitlements, privacy manifests, signing, or a measured consent prompt. Review generated manifests and entitlements and test allow, deny and restricted modes on the respective platforms before release. Confirm the push project configuration and actual device receipt separately.
- A signed Android release and an unsigned SideStore IPA are different artifacts. Verify commit, certificate where applicable, build provenance and distribution before relying on either. No release workflow dispatch, APK/IPA build or installation, Android emulator, iOS simulator, physical device, TalkBack, or VoiceOver was completed for this checkpoint. Web pixels, renderer checks and bundles do not substitute for that proof. See [test and release verification](TESTS-AND-RELEASE-VERIFICATION.md) for evidence boundaries.

## Final source and export evidence

The feature merge and first audit commit were rechecked before publishing. A follow-up audit-only receipt does not change any executable source, test, toolchain or export configuration. Final `git ls-tree` has 537 tracked mobile paths and still 147 route/layout paths. The baseline ledgers intentionally record their fixed 527-path snapshot; the 10 added files are the helper, six tests and three audit files. No screen or layout was added or removed.

| Gate | Result |
| --- | --- |
| Static gates | All six source stages passed: TypeScript; lint (0 errors, 80 warnings); contract (242 recognized, 390 registered, none unmatched); verification scripts (5/5); token, icon and dark splash check; API generation byte-identical. |
| Jest | Six shards exited 0 naturally, covering 112 distinct suites and 2,413 tests. Shards 4 and 6 printed the one-second open-handle warning and then exited. |
| Full wrapper | Timed out with Jest active after the source stages. No complete wrapper pass. |
| Android Expo export | Exit 0; one Hermes chunk, 7,965,988 bytes against 8,388,608. |
| iOS Expo export | Timed out before a completed re-export for this tree. The older verified baseline iOS receipt is not a final candidate receipt. |
| Expo Doctor | 19/20, exit 1; 15 SDK compatibility recommendations remain. No package exclusions were added. |
| Native builds and release | No Android SDK, adb, emulator or KVM in this Linux environment and no Xcode or iOS simulator. No APK/IPA, signing, install, hardware, assistive technology, release or deployment proof. |

At comparison base `4e0b444796d31ab26e285fc6546091ffd3b91542`, the candidate has 117 changed mobile paths and 31 inherited non-mobile changes (+269/-154). No nextwave change lands outside `apps/mobile`. The inherited paths are visible in a direct comparison to main and are not represented as new mobile work.

## Open checkpoints

1. Carry the verified paired leaderboard and lane histories into PR review. Keep results tied to the exact tested tree and the observed fixture scope.
2. Recheck exact test, build and API snapshots after each integration; complete the role/route index and record gaps without calling source traces working journeys. Preserve auth, institution scoping, frozen shell and shared component policy.
3. Integrate the separately reviewed engine metadata and stage each package compatibility change independently. Repeat full source gates and exports, then verify a nonpublishing Android build and an iOS build on an authorized runner before calling native-sensitive updates safe.
4. Confirm no new non-mobile changes, main unchanged by this work, and latest verified commit/tree before any final PR. Keep the existing draft and predecessor refs intact.
