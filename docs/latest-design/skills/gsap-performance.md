# gsap-performance — applied

Scope: frame budget of the scroll/motion path.
Method: the skill's checklist — transforms only, `will-change` discipline, rAF single clock, no
layout reads in the loop.

Findings
1. ONE rAF conductor drives every JS motion seat (`sheetConductor.ts`); the engine sleeps when idle
   (`lenis.raf` detaches after the last scrolling frame). Satisfied — better than per-seat loops.
2. No layout reads in the animation loop (transforms are read once on grab).
3. `will-change` on 5 seats only; `content-visibility` on 1 seat.
4. `html[data-lenis-idle]` was replaced by a JS flag precisely to avoid a root attribute invalidating
   the whole document's style (documented at the seat, 30–180ms saved per crossing).

Status: applied as audit; no finding.
