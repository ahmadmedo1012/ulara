# Lane 4 — DECISIONS.md (each ~5 lines, decisions that cost real thought)

## D1 — Contract springs vs the app's existing springs: BOTH, each in its own seat
`presets.springs` (snappy 420/13/0.55) is the world TACTILE press recipe — press-release only; its fast settle is calibrated for 2dp travel. The contract's gentle/snappy/lively (life.ts) drive SURFACE motion (entrances, sheets, toasts, slabs, dialogs). One physical language = two seat classes, not one blended spring. Press feels identical everywhere; surfaces share the web physics.

## D2 — Sheet physics through gorhom's `animationConfigs` (no custom gesture rewrite)
@gorhom/bottom-sheet v5 animates position WITH velocity; passing a WithSpringConfig gives velocity-carrying present/dismiss and rubber-band-settle without rewriting the pan gesture (which R341 forensics proved fragile near ScrollViews). Custom worklet gestures would risk the solved provider-binding contract for zero visible gain. Reduced motion keeps the 90ms timing path.

## D3 — NO per-row entrances on DataList/FlashList
Entering builders fire on cell MOUNT; FlashList recycles/unmounts cells while scrolling, so staggered rows would re-fire mid-scroll — exactly the banned "motion on every scroll tick". DataList life = row press dip (response tier) + screen-section narrative stagger. Short map-rendered lists CAN stagger (sheets do).

## D4 — Field focus: bloom overlay instead of border-width flip
The old focus style mutated borderWidth hairline→1 (a layout pass per focus, 30+ form screens). Now: constant hairline border + an overlay ring that blooms (opacity + 0.5% scale). Same visual language, zero layout, and the bloom finally FEELS physical.

## D5 — KpiCard stays static (no count-up)
CountUp shapes digits without grouping; the owner's one-formatter law (`num()`, Latin tabular) governs every rendered number — a grouped/plain drift on dashboards is worse than no count-up. CountUp remains available where the plain face is already the seat.

## D6 — ProgressBar draws with scaleX + transformOrigin, never width
Animating width re-layouts every ancestor; scaleX with `transformOrigin: right|left` (RTL-aware) is compositor-only. Re-animating on value change starts FROM the current fill (no teleport); 420ms ds ease; instant under reduced motion.

## D7 — Segmented: one sliding slab, separators retired
Per-segment background swaps teleported the selection. One absolutely-positioned slab (2dp inset) springs between slots (snappy, RTL sign flip). The inner hairline separators crossed the slab and read as cuts — removed; the outer hairline frame + inset slab carry the register. Visual delta logged in GATE-NOTES.
