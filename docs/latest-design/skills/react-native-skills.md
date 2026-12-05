# react-native-skills — applied

Scope: lists, animation, UI patterns, state, rendering, config in `apps/mobile/app` + `src`.
Method: the skill's rule-by-rule scan (prefixes list-performance-*, animation-*, ui-*, js-hoist-intl…).

Findings
1. `js-hoist-intl` — VIOLATED and FIXED: `tripoliMinutes` built a fresh `Intl.DateTimeFormat` on
   every call (called per class row). Hoisted behind a lazy module cache (`app/student/schedule.tsx`);
   the guard/catch path is preserved.
2. `list-performance-virtualize` — FlashList in 28 files; the ScrollView `.map` sites checked are
   bounded slices (`agenda.assignments.slice(0,3)`) or static arrays (QUICK_ACTIONS) — pass.
3. `ui-pressable` — 0 `TouchableOpacity`; Pressable/pressables primitive only.
4. `ui-expo-image` — 0 RN `Image` imports; 6 seats use `expo-image`.
5. `rendering-no-falsy-and` — 0 `{x && (<` JSX conditionals.
6. `animation-gpu-properties` — layout presets are banned by the repo design-law test; 32
   `useAnimatedStyle` sites carry no animated `width/height` in the scan.
7. `js-hoist-intl` elsewhere: `src/lib/format.ts` + `features/student/components.tsx` already cache
   formatters (verified, no second violation).
8. `fonts-config-plugin` — runtime `useFonts` remains (Google-font packages); moving to a config
   plugin is a native-build change outside this UI-only pass — recorded.

Status: 1 landed; 2–7 verified; 8 recorded. JEST (student/lib suites 157 tests) + tsc green.
