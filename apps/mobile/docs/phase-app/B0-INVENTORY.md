# B0 — inventory (measured on d617341f, 2026-12-05)

| area | fact |
|---|---|
| stack | Expo ~58, RN 0.88.1, expo-router ~58, React 19.3, reanimated 4.7, zustand, TanStack Query 5, FlashList 2.3, gorhom bottom-sheet 5 |
| screens | 134 route files (excluding 13 `_layout.tsx`): student, teacher, admin, owner, quality, institution, colleges, competitions, training, vision, auth, onboarding, legal, shared (search, settings, help, about, contact, campus, community, achievements) |
| navigation | role-based `(tabs)` groups per role, bar config single source `src/components/shell/roleTabs.ts`, bar `TabBar.tsx`, large-title shell, sheet host `SheetModalHost` |
| theme | `shared/design-tokens.json` -> `tokens.generated.ts`; `semantic.ts`, `type.ts`, `theme.tsx` (zustand persisted key `ula-mobile-theme`; light/dark/system; default `light`) |
| components | `src/components/ui/*` (pressables, surfaces, text, fields, form, states, data, sheet, toast, boot, screen), motion kit `src/motion/*` (PressableScale, Skeleton, CountUp, RingProgress, entrance), haptics door `src/haptics.ts`, 40+ art SVG components |
| state/data | `src/api/*` 19 modules over `client.ts`, TanStack Query, offline resilience in `src/lib/resilience`, secure token storage |
| tests | 71 test files incl. nets: render, authed, poisoned, a11y-labels, target-size, design-law |
| ActivityIndicator | 0 users (skeleton first); 90 files use Skeleton* |
| touch floor | `touchFloor = 44` (shared token) ; 13+ literal `44` boxes in app/ outside the token |
| gates (baseline) | typecheck PASS (13 s); contract-check PASS ("no drift"); expo lint 0 errors / 77 warnings (90 s); jest: suites run per file green in sampled runs (data.test 28/28); full run exceeds 110 s on the 1 CPU box so it is run in shards |
