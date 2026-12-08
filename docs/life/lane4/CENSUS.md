# Lane 4 — LIFE motion census (before → after)

Method: `grep -rln 'entering=|withSpring|withTiming|useStaggerEntrance|PressableScale|dsLayout|LinearTransition|useEntrance|CountUp|RingProgress'` per route group, then a component-graph pass to find the choke points every screen inherits from. Counts are FILES, 147 route files total.

## BEFORE (origin/main, measured 2026-12-08)

| group | files with any motion | routes | note |
|---|---|---|---|
| student | 9 | 32 | dashboards stagger; lists static |
| teacher | 5 | 21 | dashboard stagger; lists static |
| admin | 2 | 14 | near-zero |
| institution | 0 | 21 | ZERO motion — the flattest group |
| owner | 1 | 16 | dashboard only |
| quality | 1 | 10 | dashboard only |
| auth | 1 | 6 | plan draw-in only |
| top-level (public/settings/onboarding) | 3 | 14 | |
| document | 1 | 1 | |
| **withSpring call sites** | **3 files** (TabBar, pressables, PressableScale) | — | the world press spring is wired, nothing else is physical |
| toast | 0 | — | pops in/out with NO animation |
| sheets (gorhom) | timing-only (240ms bezier) | — | no physics, no velocity carry |
| ProgressBar | static width swap (layout property) | ~90 screens via KPI/ledger seats | never animates |
| LedgerRow/Card press | instant colour swap | — | no tactile dip |

## The real leverage: inherited life (the choke-point pass)

Screens import motion from shared components; upgrading the component upgrades every consumer:

| choke point | consumers | LIFE added this round |
|---|---|---|
| `ui/data.tsx` DataList/LedgerRow/KpiCard/ProgressBar | ~90 screens | row press dip, progress DRAWS (scaleX, transform-only), hairline bar re-animates on value change |
| `ui/fields.tsx` Field/SelectField/Segmented/ChipGroup | 30+ form screens | focus bloom, error nudge, SLIDING segment slab (snappy), chip dip |
| `ui/surfaces.tsx` Card/ConfirmDialog | ~60 screens | card dip, dialog arrival 0.96→1 (snappy) |
| `ui/sheet.tsx` AppSheet/ActionSheet/PickerSheet/ConfirmSheet/FilterSheet | every sheet | REAL spring present/dismiss (velocity-carrying), row cascade (capped stagger), selection tick |
| `ui/toast.tsx` ToastHost | every mutation | arrives on spring, leaves on the ds exit, press dip |
| `motion/entrance.ts` useStaggerEntrance | 20 screens | children arrive on the CONTRACT spring, stagger 48ms capped 480ms |
| `motion/presets.ts` | the whole motion system | shimmer 1600 (life.shimmerMs), staggerStep 48 (life.staggerMs) |
| `shell/TabBar.tsx` | all role shells | (already alive — dot slide, icon morph, badge pop; verified against the contract) |

## Direct screen work this round

- institution workspace overview (the 0/21 group) gets the narrative stagger (masthead → capabilities → sections cascade)
- onboarding gets the directional page turn (enter from the reading-end edge + ds exit on the old page) and the ONE ambient art-plate breath
- student FlashList rows LOSE their per-row entering (they re-fired on recycle — the D3-banned pattern; pre-existing, caught by review round 1)
- stagger step drift (60ms on 15 screens) unified to the contract's 48ms default
- toast/show haptics wired through the existing `onShow` slot (P5)

## AFTER (this branch, measured at close)

- withSpring/contract-spring call sites: 3 → **10+ files** (sheet, toast, fields, surfaces, data, entrance, PressableScale/TabBar)
- ProgressBar: draws in on ~90 screens (transform-only)
- toast + sheet + dialog + segments + fields: physical everywhere
- full counts re-run at close — see FINAL.md for the final table
