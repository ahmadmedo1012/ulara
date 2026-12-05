# explain-interface — applied

Scope: one shipped effect explained from code — the swipe-to-dismiss toast.
Method: the skill's "explain how it was built" walkthrough.

Explanation (the real construction)
1. Track phase: pointerdown sets `data-dragging`, which suspends the entrance animation
   (`animation: none`) because an animation's fill would otherwise outrank inline transforms (the
   measured bug documented at the seat).
2. `[data-drag-phase='active']` removes the transition so the card is 1:1 with the finger; the
   transform is written on the card, never via a parent variable.
3. Release: `[data-drag-phase='release']` applies `--ease-spring-soft`; a cancelled swipe springs
   back and keeps `data-dragging` (removing it would replay the entrance).
4. Dismiss: `[data-closing='true']` runs the exit keyframe; vertical wheel/touch still scrolls
   because `touch-action: pan-y`.
This is a documentation deliverable, produced from the shipped code (no code change).

Status: applied; explanation recorded.
