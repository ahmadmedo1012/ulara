# Phase APP (lane APP) — plan: flows and execution quality (B3 + B4)

Branch: wip/phase-app (worktree off origin/main e4638c3). Scope: apps/mobile only.
Rules: no main push, additive-only DB/API, consume tokens (B2 lane owns them), no gate weakening or re-pinning,
every change ships with a jest or contract test. Pixel baselines regenerate on CI by the integrator.

## Baseline (measured at e4638c3, before any change)
- tsc --noEmit: green, 22 s.
- 105k lines TS/TSX under src+app. 32 files import ScrollView; 270 `.map(` calls in app/ screens.
- DataList (FlashList v2) is used by the inbox; Pressable count 90 vs 508 a11y prop uses; expo-image in 7 files, no RN Image.
- Notifications/messages hooks still page by `page` number; `useMessages`/usePagedList do not read `nextCursor`
  (backend added `?cursor=` + `meta.nextCursor` in 1529485, additive).

## Slices (small, each green locally before hand-off)
S1  Cursor API on notifications and messages (B3). Types: PageMeta.nextCursor?. Hook: cursor walk
    (`cursor=` first call, then last id) behind usePagedList; page fallback when server omits nextCursor.
    Fixes the offset drift (duplicate/skipped rows when new items arrive mid-scroll). Tests: pure cursor
    reducer, dedupe by id, end-of-list, error retry keeps pages, contract-check still green.
S2  Offline and error states (B3). Every inbox/list screen: distinct offline vs server error vs empty copy,
    retry keeps loaded pages, mutation failure rolls back optimistic read state. Tests per state.
S3  List virtualization (B4). Audit the 32 ScrollView files; long or unbounded `.map` lists (courses,
    lessons, quizzes, search, admin tables) move to DataList with stable keyExtractor. Test: mounted rows
    stay bounded (existing M5 witness pattern in data.test.tsx).
S4  Image sizing (B4). expo-image everywhere with explicit width/height, contentFit, recyclingKey in lists,
    placeholder; no full-size avatars in rows. Test: static scan test fails on RN Image or unsized expo-image.
S5  Startup and bundle (B4). Measure with scripts/analyze-bundle.mjs (export:android), record bytes before/after;
    defer non-first-paint modules (lazy require for heavy screens/sheets), trim unused font weights if unused.
    Size gate must not grow.
S6  A11y and RTL (B4). Every Pressable/icon button gets role+label (Arabic), selected/disabled/busy state,
    live-region for toasts and counters; touch targets >= 44 (target-size net); RTL: logical start/end,
    mirrored directional icons, number/Latin isolation. Extend a11y-labels net to fail on any new gap.
S7  Flow pass (B3): onboarding, home/dashboard, courses and lessons, quizzes, profile/settings: walk each
    flow in the render nets, fix dead ends, back behaviour, keyboard overlap, loading skeletons, resume
    after kill. One defect table row per fix with before/after numbers.

## Gates per slice (all local, exact output attached to hand-off)
npm run typecheck; npx jest (changed + nets); npm run lint; deadcode and size gates from repo root
package.json scripts; npm run contract-check.

## Hand-off
Slice = small series. Delivery by git bundle (main..HEAD) or format-patch, no push (no credentials here).
Report to main every ~25 min: done / in progress / open.
