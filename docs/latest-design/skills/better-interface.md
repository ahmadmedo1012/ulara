# better-interface — applied

Scope: this branch's changed interface surface + the landing shell it touches.
Method: the skill's ranked report across a11y, layout, writing, typography, colour, UI, motion.

Ranked report (highest impact first)
1. [fixed] CLS on the plan plates — lazy SVG with no box (PlanPlate width/height). Was the only
   visible defect on the branch's surfaces.
2. [fixed] Touch tap delay on controls (`.btn` `touch-action`).
3. [fixed] Faux-weight risk on Arabic faces (`font-synthesis: none`).
4. [low] `.fb-shot` (owner inbox screenshot) has no reserved box — accepted, cropping a user's shot
   would be worse.
5. [none] Everything else in the six domains passes with the evidence in the sibling rows.

Status: report written; 1-3 implemented, 4 accepted with reason.
