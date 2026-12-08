# Lane 4 — MOTION-NOTES.md (the LIFE round's reference study)

Extends `docs/world/lane4/REFERENCE-NOTES.md` (the world rebuild's study —
read that first for the palette/type/targets method). Method, honestly stated:
the same sandbox limits apply — reference APPS are store binaries; the
web-native references were studied through their published specs/case notes
and their observable SYSTEMS (not assets). Nothing was copied. The five
motions per reference below are the ones that shaped THIS round's grammar,
each mapped to the contract (`apps/mobile/src/brand/life.ts`).

## Stripe — pointer/product-surface life
1. **Interactive product visuals replay real UI** (not decorative loops) → our ProgressBar draws with the REAL value; CountUp counts REAL data only.
2. **Gradient/pointer fields respond to input** → mobile analogue: the Segmented slab answers the finger; no pointer-driven gradients on touch (fine-pointer-only on web, lane 1).
3. **State changes land on the thing that changed** → D6: the bar re-animates from its current fill, never a teleport.
4. **Section reveals are paced, not popped** → stagger 48ms capped 480ms (the whole sequence ≤ ~1s).
5. **Restraint in work areas** → dashboards get response + light narrative only.
Mapping: `life.staggerMs/staggerMaxMs`, `durations.slow` (420ms draws).

## Linear — micro-interaction precision
1. **Sliding selection indicators** (their nav/tabs) → the Segmented slab + TabBar dot (already present) — one pattern, one spring (snappy 380/30).
2. **Keyboard-first feel: nothing waits for the pointer** → press feedback rides onPressIn (90ms beat), not the click.
3. **Sub-pixel discipline: transforms only** → scaleX draws (D6), translate slides; zero layout animation.
4. **Toast/command feedback is terse** → toast: snappy arrival, 160ms exit, dip on press.
5. **Dark/light state parity** → every recipe is theme-token driven, no light-only motion.

## Vercel — restraint and state feedback
1. **Copy-and-state feedback (button → check)** → the tactile Button's loading spinner; success morph deferred (honest gap in FINAL.md — no fake success flash without a real success signal).
2. **Page transitions: minimal travel, fast settle** → native-stack platform animations kept (RTL-aware, gesture-safe — R326's finding stands; custom slides would fight the native back gesture).
3. **Skeleton → content with no layout jump** → DataList tri-state keeps the same column; shimmer 1600ms.
4. **Destructive confirmations slow down** → ConfirmDialog arrives 0.96→1 on snappy; backdrop fade unchanged.
5. **One easing family everywhere** → ds ease (0.22,1,0.36,1) + the three springs; no ad-hoc curves anywhere in the diff.

## Apple (HIG + product pages) — narrative and depth
1. **Scroll narrative hands off between text and media** → onboarding: directional page turn (reading-end edge) + the plate breathing behind the copy.
2. **Sheets scale from their trigger origin** → gorhom's spring-settled sheets (D2); ConfirmDialog scales from centre (its "trigger" is the whole screen).
3. **Reduced motion is a designed twin** → every builder carries ReduceMotion.System AND the React gate (double coverage).
4. **System controls keep system physics** → RN Switch stays native (thumb already physical); we add the selection tick, not a custom thumb (FINAL: honest choice).
5. **Nothing important sits under motion** → toasts never block input; entrances never gate interactivity (worklet-driven, off the JS thread).

## Headspace — calm ambient life
1. **Breathing illustration loops (slow, desynchronised)** → onboarding plates breathe 9s half-swing (±5dp + 0.6% scale) — ONE ambient group, under the ≤2 budget.
2. **Friendly arrival easing, never bouncy chrome** → gentle spring (170/26) for children, snappy (380/30) for controls; lively reserved.
3. **Illustrations react to state, not clocks** → plates drift only while their page is mounted; cancelled on unmount.
4. **Colour does the state work in calm mode** → reduced-motion twins are colour/outline swaps.
5. **One signal colour** → progress/selection slides ride the amber/ink seats only.

## Things 3 / Apple Fitness / Arc (native feel)
1. **Checkboxes that draw** → PickerSheet's check mark rides the row cascade; drawn-tick for a future Checkbox component (logged, not built — no Checkbox exists in the kit today).
2. **Progress rings fill like liquid** → RingProgress strokeDashoffset on the UI thread (pre-existing, verified alive).
3. **Velocity-aware sheets** → D2 (gorhom spring configs; the fling carries into the settle).
4. **Lists settle, never pop** → dsLayout (LinearTransition) on sheet rows; DataList rows deliberately static (D3).
5. **Haptics as the physical floor** → selection/impact/notify through ONE gated module; commits only.

## Honesty ledger (what was NOT re-measured this round)
- No reference app was opened in an instrumented browser this round (time
  went to the 147-screen tree); the five-motions lists are the systems as
  documented by their makers and observed as users, mapped — never copied —
  to contract values.
- Emulator filmstrips: the capture rig exists (r366) but CI minutes are
  finite — one milestone run is proposed in REQUESTS.md R3; local software
  rasterisation makes absolute fps meaningless (relative checks only).
- Real-device 60/120fps claims: NOT measured (no hardware). Budgets tracked
  structurally (transform/opacity-only, ≤2 ambient groups, JS ≤ ~6KB gz added
  across the shared components).
