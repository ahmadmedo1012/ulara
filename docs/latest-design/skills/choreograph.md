# choreograph — applied

Scope: landing page-load sequence + sheet/toast stacks (`lib/motion/introGate.ts`, `sheetConductor.ts`).
Method: one entrance per container, non-uniform stagger, never block interaction, survive interruption.

Findings
1. One entrance per container: the intro gate owns the page-load sequence and child seats do not
   re-animate on mount (`introGate.ts` gate + `sessionStorage['ulara-intro-skip']`). Satisfied.
2. No stagger on keyboard/high-frequency UI: command palette, dropdowns and menus appear with no
   per-item delay (no `animation-delay` on menu seats). Satisfied.
3. Interaction never waits: `sheetConductor` releases the closing sheet before the exit finishes,
   the stack is `pointer-events: none` until each toast lands.
4. Interruption: `sheetExit.ts` reads the live transform, so a re-open mid-exit reverses from the
   current value instead of snapping to zero.

Status: applied as review; 1-4 satisfied (evidence above); nothing added.
