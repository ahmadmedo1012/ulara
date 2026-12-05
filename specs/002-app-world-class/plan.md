# Implementation Plan: 002-app-world-class

**Branch**: `app/world-class` | **Date**: 2026-12-06 | **Spec**: `specs/002-app-world-class/spec.md`

## Summary

Raise the ULARA mobile app (Expo ~58.1 / RN 0.88.1 / Hermes / expo-router / FlashList 2.3.3, Arabic-first RTL, 134 screens) to world-class per the spec's US1–US8, and make its GitHub Actions Android/iOS pipeline deterministic and observable — through the existing capture rig, jest nets and law tests, in phases A0–A15, one branch, one PR.

## Technical Context

- **Language/Version**: TypeScript (React 19.3, RN 0.88.1, Expo SDK ~58.1), Node ≥ 20 < 25, npm workspaces (npm only — no yarn/pnpm).
- **Primary dependencies**: expo-router, reanimated 4.7.2, @shopify/flash-list 2.3.3, TanStack Query 5, zustand, gorhom bottom-sheet 5, expo-image, expo-haptics, react-native-keyboard-controller (FormScreen).
- **Storage**: PostgreSQL backend (out of lane), SecureStore (session; frozen), AsyncStorage (`ula-mobile-*` cache/prefs).
- **Testing**: jest (71 test files; law/nets under `src/test/`, design suites under `src/design/`), Maestro flows on KVM emulators via `mobile-capture-r366.yml`, soak via `mobile-soak.yml`.
- **Target platform**: Android (API 36 readiness) + iOS (HIG; unsigned IPA proof via SideStore workflow). No web target in this lane.
- **Performance goals**: TTFD p50 ≤ 2,500 ms (rig mid-tier); JS ≤ 8 MB/platform (existing gate, may tighten); 60 fps list scroll on mid-tier; memory flat on long scrolls; build minutes reduced vs A0 baseline.
- **Constraints**: frozen contracts (`CONTRACTS.md`); auth/session/offline behaviour frozen; tokens additive only; Arabic-first RTL; exam screens silent; zero-trace; one branch/one PR; hourly rebase.

## Reuse strategy (build on main, never redo)

Already on main and to be leveraged, not rebuilt: `touchFloor` token + `target-size.test.tsx`; theme default system + `web-parity.test.ts`; onboarding a11y; `RoleSideRail`/`shellFor` ≥ 840 dp; Messages master-detail (`useMasterDetail`); `usePagedList` cursor walk + `dedupeById`; `DataList` (FlashList v2/FlatList fallback); `Refreshable` (PTR); `src/haptics.ts` grammar door + kill-switch; reduced-motion entrance kit + stack cross-fades; `FormScreen`/`useFormValidation` (zod + Arabic); `AppSheet` family + `SheetModalHost`; `Skeleton/SkeletonList`; `EmptyState/ErrorState/OfflineState/OfflineBanner`; `Glyph` duotone family (58 defs); `analyze-bundle.mjs`; version-code derivation + test.

## Phase → workstream map

| Phase | Workstream | Primary instruments |
|---|---|---|
| A0 | Baseline: spec-kit artifacts, BENCHMARK-2, CENSUS, capture matrix on baseline, cold start/bundle/FPS/memory/APK/IPA/minutes numbers | rig quick+full dispatches; census docs |
| A1 | Pipeline: lockfile-exact installs, cache tuning, minutes, preflight fail-fast, versioning doc, job summaries, size budget gate, R8/Hermes verification, API 36/iOS SDK readiness, privacy manifest + permission audit, reproducibility notes, retries with clear failures | `mobile.yml`, `android-apk.yml`, `build-ios-sidestore.yml`, real dispatches on branch |
| A2 | First launch: native splash, cold-start path, adaptive/monochrome icons, iOS icon variants, names/bundle ids | `expo-splash-screen` config, `app.config.ts`, rig cold-start files |
| A3 | Onboarding & auth forms: autofill/textContentType matrix, return-key chaining, inline validation Arabic copy, OTP, keyboard avoidance, busy/success/failure, no dead ends — auth logic frozen | jest nets on auth screens; capture sheets |
| A4 | Role homes: one continue/next-step hero per role, calm hierarchy, skeletons, PTR, tablet/landscape (perfect the rail) | per-role capture matrix; a11y nets |
| A5 | Lists: FlashList + stable keys + cursor paging everywhere, skeleton→content no-jump, distinct offline/error/empty, retry keeps pages, image placeholders, memory flat | list net tests; rig scroll recordings |
| A6 | Navigation: tab bars/headers/large titles, predictive back, swipe-back, deep links, rail, no dead ends, state restoration | navigation-stability net; process-death scenario |
| A7 | Components & shapes: full kit states (loading/destructive), 22 px/pill language, one elevation system, glyph crispness | per-primitive tests; dev-gallery sheets |
| A8 | Fonts & typography: no FOUT/jump, weights audit, leading floors at 1.0/2.0, truncation/wrapping, numerals, no clipped diacritics | type tests + font-2.0 capture matrix |
| A9 | Themes: light/dark/system parity AA, edge-to-edge Android 15/16, increased contrast, dynamic type max | contrast.test extension; capture matrix |
| A10 | Motion & haptics: one easing family, enter/exit kit, gesture feel, haptic grammar, exam silence, 60/120 fps measured | motion nets; rig recordings; HAPTICS-AUDIT |
| A11 | Images & art: original illustrations, expo-image everywhere + placeholders, splash/icons, store screenshot sets as artifacts | capture rig screenshot lane |
| A12 | Platform polish: M3 touches, notification channels, share sheet, back gesture, foldables; iOS HIG safe areas/context menus/sheets | platform nets; capture matrix |
| A13 | A11y & RTL: Arabic labels/roles/states, focus order, live regions, 48 dp, 200% font, mirrored directional icons, isolates, reduced motion — nets raised | a11y nets extension; TalkBack/VoiceOver passes on rig |
| A14 | Performance & reliability: startup, JS thread, re-renders, memory leaks, ANR-free soak, offline/poor network, bundle trimming — numbers recorded | soak; analyze-bundle; rig timings |
| A15 | Convergence: second census vs A0, feature-parity rows, store-readiness docs (no submission), analyze+converge, FINAL.md | full capture; spec-kit close-out |

## Verification strategy (per constitution A2)

1. Evidence runs on the branch: `gh workflow run mobile-capture-r366.yml --ref app/world-class -f matrix_set=quick|full`; `gh workflow run android-apk.yml --ref app/world-class -f lane=qa`; `gh workflow run build-ios-sidestore.yml --ref app/world-class -f ref=app/world-class`.
2. Local fast loop per slice: `npm run typecheck`, targeted jest, lint, `npm run contract-check`, deadcode/size gates; heavy jobs in background CI.
3. Every rule → jest net in `src/test/` (or design suite). Every reshaped screen family → fresh-context reviewer ≥ 9/10.
4. Phase close → before/after sheets + numbers appended to `apps/mobile/docs/world-class/PHASES.md` evidence tables and ticked tasks with SHA + evidence.

## Risk register

- **Parallel lanes on main** → hourly rebase; conflicts on non-app files resolved in main's favour.
- **Emulator flakiness** → rig already suppresses ANR dialogs; retries at step level with named failures only.
- **Frozen-contract temptation** (e.g., "just tweak session refresh") → forbidden; propose in API-REQUESTS/notes instead.
- **macOS minutes cost (10×)** → sidestore IPA dispatched at milestones, not per commit.
- **Pre-existing red on main** (zero-trace job from history) → documented, not this lane's repair (history rewrite out of scope).
