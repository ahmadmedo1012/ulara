# 013-mobile-life — Tasks (each tick carries its commit SHA)

## Phase 0 — contract
- [x] life.ts byte-for-byte + brand barrel export — (c0d0a1f… see `git log --grep "LIFE CONTRACT"`)
- [x] docs/life/lane4 skeleton (CENSUS, LIFE) + specs/013-mobile-life — (docs commit)

## Phase 1 — the motion grammar on components
- [x] presets: shimmer 1600 / stagger 48 (contract) + test pins — (P1 commit)
- [x] entrance: contract spring "rise" default + 480ms cap + tests — (P1 commit)
- [x] sheet: snappy spring present/dismiss; ActionSheet/PickerSheet cascade + selection tick — (P1 commit)
- [x] toast: arrival spring + ds exit + press dip — (P1 commit)
- [x] fields: focus bloom + error nudge + sliding Segmented slab + chip dip — (P1 commit)
- [x] surfaces: Card dip + ConfirmDialog arrival — (P1 commit)
- [x] data: ProgressBar scaleX draw-in + LedgerRow dip + shared usePressDip — (data commit)

## Phase 2 — gestures & choreography
- [x] sheet drag velocity carry (gorhom native + spring configs) — (P1 commit; DECISIONS D2)
- [x] toast onShow → outcome haptics wired at the host — (P5 commit)

## Phase 3 — screens
- [ ] institution group stagger + tactile rows (the 0/21 gap)
- [ ] onboarding parallax shape drift (≤ 2 ambient groups)
- [ ] splash → home continuity verified (fonts-first reveal, no white flash)

## Phase 4 — verification
- [ ] tsc clean; full jest green (single worker); lint 0 errors
- [ ] census round 2 (per-group counts)
- [ ] CI (android-apk QA lane) green on the branch
- [ ] FINAL.md with per-surface before/after + honest gaps
