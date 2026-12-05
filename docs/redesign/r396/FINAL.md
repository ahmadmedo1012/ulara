# r396 — FINAL

**Marker:** `R396-FINAL`
**Branch:** `design/r396-mobile-app`
**Cut from:** `origin/main` @ `5da70e2a`
**PR:** [#99](https://github.com/ahmadmedo1012/ulara/pull/99) — draft, one PR, not merged
**Docs head:** the commit that adds this file is the last docs commit; the code
head before it is `ffa4ad07` (gallery), preceded by `a3d8fcf4` (nets),
`c7e45ce6` (announcements), `cc6f0f31` (Dynamic Type), `3536cf16` (design law
+ records + skills), `0f908665` (zero-trace re-key). The PR's own head SHA is
the authoritative one — see the PR's Checks tab.

## 1. Before → after, per instrument

| instrument | before (`5da70e2a`) | after (this head) | measured how |
|---|---|---|---|
| jest suites | 67 | **71** | `npx jest --ci` |
| jest tests | 2039 | **2204** | same |
| bundle · android | 7.50 MB | **7.50 MB** (budget 8.00) | `npx expo export --platform android` + byte sum |
| bundle · ios | 7.50 MB | **7.50 MB** (budget 8.00) | `npx expo export --platform ios` + byte sum |
| typecheck | PASS | **PASS** | `npx tsc --noEmit` |
| expo lint | PASS (0 errors) | **PASS (0 errors)** | `npx expo lint -- --max-warnings 999` |
| contract-check | PASS (253 routes, 0 drift) | **PASS** | `npm run contract-check` |
| tokens/icons/splash | PASS | **PASS** (byte-identical) | `npm run tokens:check` |
| zero-trace | **FAIL on `origin/main`** (two prior-round docs carried a retired name once each) | **PASS** | `bash scripts/brand/zero-trace.sh` |
| touch targets < 44 dp | no instrument across the tree | **0 offenders / 134 routes** | `src/test/target-size.test.tsx` |
| unlabeled interactive nodes | 0 | **0** | `src/test/a11y-labels.test.tsx` |
| contrast failures | 0 (pinned) | **0** | `src/design/contrast.test.ts` |
| screens migrated / at standard | — | **134 / 134** (route nets) + the shared grammar changed for every screen | `LEDGER-table.md` |
| dependencies added | — | **0** | `git diff origin/main -- apps/mobile/package*.json` empty |
| native fingerprint changes | — | **0** | `app.config.ts` untouched |

**CI-verified head: `e7a29457`** — Mobile run
[47470724956](https://github.com/ahmadmedo1012/ulara/actions/runs/47470724956)
(lane `fast`) finished **success** on that exact commit. The documentation
commit that adds this line sits on top of it and touches no code, no test and
no gate input.

**CI (authoritative, on this branch):** the Mobile workflow was dispatched on
`design/r396-mobile-app` (`workflow_dispatch`, lane `fast`) and its
**Mobile gates (typecheck · lint · contract · export)** job passed every step on
head `709d0338` — [run 47470261468](https://github.com/ahmadmedo1012/ulara/actions/runs/47470261468):
typecheck ✓ · expo lint ✓ · contract-check ✓ · generated-code drift ✓ · jest
render net ✓ · export android ✓ · export ios ✓ · bundle budget ✓. The
native/smoke lanes were skipped by the lane contract (a JS-only change never
queues Gradle). The same head: **Size gate ✓**, **Zero-trace ✓**, **Design
gates ✓**, **Lint ✓**, **Typecheck ✓**; **deadcode-ratchet ✗** for the
pre-existing jscpd regression documented above.

The whole fast lane also ran locally in one command: `bash apps/mobile/scripts/fast-lane.sh`
→ `FAST LANE PASS — 188s` (typecheck 12s · lint 35s · contract 4s · tokens 1s ·
api-types no drift · jest 74s · export android 28s · export ios 28s · budget
7.50/8.00 both).

## 1b. Second pass (same branch, same PR — the owner asked for a re-read of the brief)

Measured additions after the first PR body was written:

| item | before this pass | after | how |
|---|---|---|---|
| reading-column declarations | 2 raw `maxWidth: 640` (tab row + one dashboard) | **1** (`src/design/layout.ts`), read by 6 surfaces | grep + `design-law.test.ts` |
| tablet consistency | only the student dashboard capped; every other screen full-bleed | **every** shell/list/sheet caps to the same centred column | static + render nets |
| static design-law rules | none (the law lived in prose) | **6 pattern rules + 2 structural asserts**, 9 documented self-expiring exceptions | `src/test/design-law.test.ts` |
| jest | 69 / 2189 | **71 / 2204** | `npx jest --ci` |

## 2. What changed, by role/surface

Because the app's screens are built from shared primitives, the two primitive
fixes reach every role at once; the nets then prove each route still renders,
names its controls and clears the touch floor.

| surface | r396 effect |
|---|---|
| student | primary actions (submit, start exam, join live) get the Dynamic Type fix; rows grow with text size; error/offline states now announce |
| teacher | same for grading, attendance and publish actions; list rows; state announcements |
| admin / quality / owner | same; console rows and dialogs; state announcements |
| institution workspace | same; its long registers inherit the row floor |
| public/shared (auth, onboarding, settings, help, legal…) | same; auth forms' error states announce |
| every role | the new `target-size` net holds the 44 dp floor; the gallery gives a single inspection surface |

## 3. The three screens to feel first

1. **Sign-in** (`app/auth/index.tsx`) — Dynamic Type at 2.0: the primary pill
   grows instead of clipping its label.
2. **Any list console** (e.g. student courses, teacher students) — rows now
   scale with the reader's text size; error/offline states are announced.
3. **`ulara://dev-gallery`** (dev builds) — the whole grammar in one page, both
   themes, so the next round reviews primitives, not screens.

## 4. NOT done (and exactly why)

| item | why | the instrument that would close it |
|---|---|---|
| cold start → first interactive frame | no `adb`/`emulator` in this environment | `adb shell am start -W`, Pixel-5-class AVD, release build |
| janky frames ≤5%, p99 frame ≤32 ms, tab-switch ≤100 ms | same | `dumpsys gfxinfo <pkg> framestats` over 20 tab switches / 20 sheet cycles / a 200-row fling |
| APK size per ABI | needs a native build | `android-apk.yml` artefact, `unzip -l` per ABI |
| memory after a 10-minute soak | needs a device | `adb shell dumpsys meminfo` around `soak-run.sh` |
| VoiceOver / TalkBack passes | needs a device and a human ear | device pass on sign-in, student dashboard, course page, exam runner, notifications |
| screenshots / contact sheets / recordings | needs a device or the macOS capture rig | `mobile-capture-r366.yml` (workflow dispatch on this branch was not attempted: no token in this environment) |
| iOS evidence | needs macOS | `build-ios-sidestore.yml` |
| tablet / foldable / landscape layouts | needs AVDs | Pixel Tablet AVD + foldable AVD; the width-class rail and panes are in `PROPOSALS.md` |
| store assets (feature graphic, screenshot sets) | must be captured from a real running app; fabricated sets are forbidden | a committed capture script run against a device build |
| widgets / quick actions | native targets → native project | `PROPOSALS.md` #6/#7 |
| `scripts/deadcode/check.sh` — **red, pre-existing** | jscpd reports `242 → 244` duplicate blocks. Reproduced on a **clean `origin/main` worktree** with the pinned `jscpd.json` + jscpd 5.4.2: main alone reports 244. This branch touches no `frontend/**` file, so the regression is not ours; paying it down is frontend-seat work. The PR's `deadcode-ratchet` check therefore fails for the same reason it fails on `main`. | fix the two duplicated blocks in `frontend/src` (or re-pin after a real pay-down) |
| R4 first-minute frame recordings, R13 two empty contact-sheet passes | device-only, as above | the r366 rig |

## 5. Honest self-assessment against section 10 of the brief

- Branch cut from the current `origin/main`, one PR open to `main`, not merged:
  **yes**.
- Local gate ladder green on the head; zero-trace PASS; bundle ≤ 8 MB:
  **yes** — except `scripts/deadcode/check.sh`, which is **red on `origin/main`
  itself** (jscpd 242→244, reproduced on a clean main worktree) and therefore
  red here for a reason this branch did not cause.
- Every route in the LEDGER migrated or proven-at-standard **N/N**:
  **yes by the four route nets** (134/134); this is a proof-by-instrument, not
  a per-screen device walk, and is stated as such everywhere it appears.
- Every role walked on phone **and** tablet, light **and** dark, RTL, font
  scale 1.0/1.5: **NO** — no device. Dark/light and RTL are covered in the
  tree (the app is force-RTL; contrast is computed for both themes); tablet and
  font-scale walks are device work and are listed above.
- Two consecutive empty contact-sheet passes: **NO** (no capture rig run).
- Android emulator numbers before/after: **NO** (no emulator).
- Skills installed with proof-of-use rows: **yes** (6, `SKILLS.md`).
- PATTERNS ≥60 rows with shipped commits: **yes** (64).
- PROPOSALS lists what is infeasible without a native change: **yes** (12 rows).
- `docs/redesign/r396/*` written, FINAL carries `R396-FINAL` + SHA + numbers +
  NOT-done list: **yes**.
- One short Arabic message to the owner: **yes**.

The round therefore delivers what this environment can prove — a real
accessibility/Dynamic Type defect fixed on the control every screen uses, a
new whole-tree 44 dp instrument at 0 offenders, an announcement layer, the
written design law, six installed reference skills with proof of use, and the
records — and declines to claim the device numbers it could not take.
