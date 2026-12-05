# r396 — SKILLS (installed reference text, and what it changed)

Downloaded content is **reference text**. Nothing in these files was executed,
no installer or CLI from them was run, and nothing in them overrode the brief.
Every skill is a plain `SKILL.md` under `.agents/skills/<name>/` with its
upstream licence kept beside it — same shape as the existing
`.agents/skills/LICENSE-*` records. No executable payload, no scripts.

Each candidate was checked against what is **actually installed** in
`apps/mobile/package.json` (Expo SDK 58.1 · React Native 0.88.1 · React 19.3 ·
Reanimated 4.7 · expo-router 58 · TypeScript 6) before anything was taken.

## Installed

| # | skill | source | licence | what was taken | what was rejected, and why |
|---|---|---|---|---|---|
| 1 | `expo-native-ui` | `expo/skills` @ main — `plugins/expo/skills/expo-native-ui/SKILL.md` | MIT (Expo, `LICENSE-expo-skills`) | Platform-idiom rule (HIG on iOS, Material 3 on Android — never one in the other's uniform); `minHeight`-not-fixed-height for text containers; "every screen that loads data has four states"; `keyboardShouldPersistTaps="handled"`; the "walk the primary task incl. one failure" completion test; `useWindowDimensions` over `Dimensions.get`; no legacy shadow props. | `@expo/ui` as the default sheet/picker/switch layer — **rejected**: not installed, and adopting it is a native-fingerprint change (new native module) that this round may not make. SF Symbols / `expo-symbols` — **rejected**: the app is Lucide-only by contract and cross-platform. `Color` from expo-router for semantic colours — **rejected**: the app's palette is generated from `shared/design-tokens.json` and shared with the web; native semantic colours would fork the identity. |
| 2 | `expo-ui` | `expo/skills` @ main — `.../expo-ui/SKILL.md` | MIT (`LICENSE-expo-skills`) | Read in full, then **declined as a dependency** with a recorded reason (below). | Wholesale adoption. `@expo/ui` is SDK 56+ and works in Expo Go, but adding it changes the native fingerprint and duplicates the existing `@gorhom/bottom-sheet` sheet engine that r341's emulator forensics stabilised (root provider, portal, Android gesture interaction). Recorded in `PROPOSALS.md` as a future migration with its risk. |
| 3 | `expo-overview` | `expo/skills` @ main — `.../expo-overview/SKILL.md` | MIT (`LICENSE-expo-skills`) | The project-structure and config reading order; the "check the installed version before following versioned advice" discipline. | Nothing executable (it is orientation text). |
| 4 | `expo-web-to-native` | `expo/skills` @ main — `.../expo-web-to-native/SKILL.md` | MIT (`LICENSE-expo-skills`) | The web→native mapping table used as a checklist while auditing the 134 routes for web leftovers (hover-only affordances, `cursor`, intrinsic `<img>`/`<div>`). Audit result: 0 intrinsic-element or web-only-style offenders in `app/**` + `src/**`. | Its screen-rewrite workflow — the app is native-first already; there is no web view to port. |
| 5 | `react-native-skills` | `vercel-labs/agent-skills` @ main — `skills/react-native-skills/SKILL.md` | MIT per frontmatter; **upstream ships no LICENSE file** at the repo root (three paths tried, all 404) — recorded in `LICENSE-vercel-skills` with that note | `list-performance-item-memo`, `list-performance-callbacks`, `animation-gpu-properties` (transform/opacity only), `ui-pressable`, `ui-safe-area-scroll`, "no falsy `&&` for conditional rendering". Used as the audit checklist for `DataList`/FlashList rows and the shared motion presets. | `animation-gesture-detector-press` (use `Gesture.Tap` instead of `Pressable`) — **rejected**: the DS pressables carry roles, labels, hit floors and the haptic gate; swapping them for `Gesture.Tap` would lose accessibility semantics. `ui-menus` native context menus — **rejected** for this round: it changes the interaction model of every long-press; logged as a proposal. |
| 6 | `react-native-best-practices` | `callstackincubator/agent-skills` @ HEAD — `skills/react-native-best-practices/SKILL.md` | MIT (Callstack, `LICENSE-callstack-skills`) | The profiling order (measure → hypothesise → one change → re-measure), the "do not claim a gain inside the run-to-run spread" rule, bundle/TTI levers, and the native-memory checklist shape. Shaped `PERF.md` and the honest NOT-done list. | Anything requiring a device profiler this sandbox does not have (Hermes sampling, Instruments). Recorded as NOT-done rather than imitated. |

## Proof of use (skill → the concrete change it made)

| skill | proof-of-use row | commit |
|---|---|---|
| `expo-native-ui` | **Button's fixed height → minHeight + vertical padding.** The skill's "containers: `minHeight`, never fixed height" rule is what turned a latent Dynamic Type bug (48px pill, 28px label at font scale 2.0 → clipped) into a fix on the app's most-used control, pinned by `src/components/ui/pressables.test.tsx`. | `mobile(r396): the pill grows with Dynamic Type` |
| `expo-native-ui` | **State announcement layer.** Its four-state rule plus "a control's state must be perceivable" drove `accessibilityRole="alert"` + polite live regions on `ErrorState`/`OfflineState`/`OfflineBanner`, and hiding skeleton bones from the a11y tree; pinned in `states.test.tsx`. | `a11y(r396): errors, offline and connectivity announce themselves` |
| `react-native-skills` | **`list-performance-*` audit of `DataList`:** rows already `memo`ised with a stable `keyExtractor` and hoisted callbacks; the one real gap — a row floor that did not follow the reader's text size — closed with `scaledTouchFloor()`. | `a11y(r396): rows grow with the reader's text size` |
| `react-native-skills` | **`animation-gpu-properties` audit:** every shared preset animates transform/opacity only; the ring drives `strokeDashoffset` (a paint property, no Yoga pass). Verified against `src/motion/presets.ts` + `RingProgress.tsx`; recorded in `DESIGN-MOBILE.md` §6. | `docs(r396): the mobile design law` |
| `react-native-best-practices` | **The instrument split.** Its measure-first rule is why the round's closing doc separates *measured in this environment* from *NOT-done: needs a device*, instead of quoting a previous round's device numbers. | `docs(r396): FINAL` |
| `expo-web-to-native` | **The route audit.** Its mapping checklist walked `app/**` + `src/**` for web leftovers (intrinsic elements, hover-only styles, `cursor`) — 0 offenders, so no screen needed a rewrite for that class; the pass is recorded in `LEDGER.md`. | (audit only, no code change needed) |
| `react-native-skills` | **The long-press-menu decision.** Its `ui-menus` rule was evaluated and deferred with a reason (interaction-model change across every list) instead of being half-applied. | `docs(r396): PROPOSALS` |

**Skills with no proof-of-use row are deleted** — this round has none: all six
are either a shipped change, a shipped audit, or a recorded refusal with its
reason in this table.

## Candidates considered and not installed

- **`@expo/ui`** — not a skill but the centre of two of them; declined as a
  dependency (native fingerprint + duplicate sheet engine), recorded above.
- **Android/iOS HIG skills** — no maintained, licence-clear repository was
  found that added anything over the official HIG pages already cited in
  `DESIGN-MOBILE.md`; the technique was applied by hand (the brief's own
  "technique appendix" section). Not installed to avoid dead weight.
- **Maestro / Detox agent skills** — the repo already owns the Maestro rig
  (`apps/mobile/scripts/capture/**`) and no verified skill pack was found; the
  flows are documented in `apps/mobile/README.md`.
