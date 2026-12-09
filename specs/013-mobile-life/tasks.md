# 013-mobile-life — Tasks (each tick carries its commit SHA)

## Phase 0 — contract
- [x] life.ts byte-for-byte + brand barrel export — 7d9f21af
- [x] docs/life/lane4 skeleton (CENSUS, LIFE) + specs/013-mobile-life — 40106742

## Phase 1 — the motion grammar on components
- [x] presets: shimmer 1600 / stagger 48 (contract) + test pins — 30318651
- [x] entrance: contract spring "rise" default + 480ms cap + tests — 30318651
- [x] sheet: snappy spring present/dismiss; ActionSheet/PickerSheet cascade + selection tick — 30318651
- [x] toast: arrival spring + ds exit + press dip — 30318651
- [x] fields: focus bloom + error nudge + sliding Segmented slab + chip dip — 30318651
- [x] surfaces: Card dip + ConfirmDialog arrival — 30318651
- [x] data: ProgressBar scaleX draw-in + LedgerRow dip + shared usePressDip — 30318651

## Phase 2 — gestures & choreography
- [x] sheet drag velocity carry (gorhom native + spring configs) — 30318651 (DECISIONS D2)
- [x] toast onShow → outcome haptics wired at the host — 40106742

## Phase 3 — screens
- [x] institution overview stagger (the 0/21 group) — 40106742
- [x] onboarding directional arrival + ds exit + ONE ambient breath group — 40106742 (+ review-2 fix commit)
- [x] splash → home continuity verified (fonts+rtl+theme gate before hideAsync — pre-existing, verified against _layout.tsx) — 40106742 (docs)

## Phase 4 — verification
- [x] tsc clean; full jest green (88 suites / 2298 tests, single worker); lint 0 errors (2 pre-existing warnings in untouched files)
- [x] census round 2 (CENSUS.md updated: inherited-life table + direct screen work)
- [x] CI: Android APK QA lane green on the branch (run 48168646416); web-lane reds pre-existing on main (GATE-NOTES)
- [x] FINAL.md with per-surface before/after + honest gaps
- [x] review round 1 (code-level, agent_3e2a4a6d): 6 defects found → all fixed + 4 governance gaps closed; round 2 re-scored

## Honest deviations
- The capture rig (`mobile-capture-r366`) could not produce filmstrip artifacts — it fails on EVERY branch incl. main (5 run IDs in GATE-NOTES); reviews ran code-level. R3 carries the fix ask.
- `life.ts` dead seats (`enter()`, `routeMs`, `sharedMs`) stay: the file is mandated byte-for-byte; documented in GATE-NOTES.

