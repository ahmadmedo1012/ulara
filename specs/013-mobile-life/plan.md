# 013-mobile-life — Plan

## Choke-point strategy (why components, not screens)
147 screens inherit motion from ~12 shared components. One edit lifts every consumer with zero per-screen risk. Screen-level work only where components cannot reach (institution sections, onboarding, toast wiring).

## Stack decisions
- Springs: contract `life.ts` (gentle/snappy/lively) via `springConfig()`; the app's press spring (presets.snappy) stays press-release-only (world recipe).
- Sheets: @gorhom/bottom-sheet `animationConfigs` accepts a `WithSpringConfig` — pass the contract snappy (stiffness 380 / damping 30 / mass 1). Velocity carry comes free (the package animates position with velocity).
- Progress draw: `scaleX` + `transformOrigin` (RN 0.76+ supports the CSS-like origin string) — transform-only, never width.
- Sliding Segmented slab: measured width / n, `translateX` sign flips under I18nManager.isRTL (same math as TabBar's indicatorOffset).
- Entrances: `useStaggerEntrance` refitted to the contract spring builder ("rise"), cap 480ms; emulator gate kept.
- Reduce motion: builders carry `ReduceMotion.System` AND the `useReduceMotion` React gate (double coverage, pre-existing pattern).

## Risks & mitigations
- FlashList + entering → re-fire on recycle: NOT adopted (per-row entering rejected).
- jest reanimated mock: verified `springify/stiffness/damping/mass/reduceMotion` chainable in `lib/module/mock.js` before refitting entrance tests.
- gorhom typing: animationConfigs union (timing | spring) — useMemo returns the union; tsc-checked.
- OOM in jest full runs: single worker for full-suite verification.
