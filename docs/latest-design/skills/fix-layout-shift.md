# fix-layout-shift — applied

Scope: every lazy image / async box.
Method: the skill's CLS sweep — declared dimensions, reserved boxes, no async pushes.

Findings
1. `PlanPlate` art had no `width`/`height`; the six plan SVGs are all drawn on 760×740, so the
   browser could not reserve the box and the title bar jumped on slow connections. FIXED
   (`components/landing/plates/PlanPlate.tsx`).
2. `.duo-stage` reserves via `aspect-ratio: 1344/620`; `.duo-strip` via `1440/384`; skeletons use
   the shimmer seat with fixed height. Satisfied.
3. `.fb-shot` (owner feedback inbox) still has no reserved box — user-uploaded shots of unknown
   ratio; a fixed box would crop them. Recorded in PIXEL-IMPACT as a known, accepted shift.

Status: finding 1 implemented; 2 verified; 3 recorded.
