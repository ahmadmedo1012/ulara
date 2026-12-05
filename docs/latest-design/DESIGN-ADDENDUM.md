# DESIGN-ADDENDUM — law additions for the owner to fold into DESIGN.md

Marker: `LATEST-DESIGN-ADDENDUM`. `DESIGN.md` is a shared artifact and was not rewritten by this
branch. Each item below is a rule this branch proved in code; the owner merges them when the branch
merges.

1. **Synthesis law.** `font-synthesis: none` on the document root. Weights come from the drawn
   masters; a faux bold smears joined Arabic. (`styles/base.css`.)
2. **Tap law.** Interactive controls carry `touch-action: manipulation`; drag surfaces declare their
   own axis (`none` on handles, `pan-y` on swipe-to-dismiss rows). (`styles/components.css`.)
3. **Reserved-box law.** Every lazy image carries `width`/`height` (its asset's own canvas) or a CSS
   `aspect-ratio`; no below-fold media may reflow the page after load. (`PlanPlate`, `duo-stage`.)
4. **Modern-CSS backlog (not adopted).** `@starting-style` for transition-based entries, `@property`
   for typed interpolation, `interpolate-size` for `height: auto`, and container queries are all
   available in our browser floor but would move pixel cells; they are follow-ups, not law yet.
5. **Scroll engine law (restated for the record).** One rAF conductor drives every JS motion seat;
   Lenis never starts its own loop, never initialises under reduced motion, and never runs on a
   coarse pointer. Scroll-linked animation prefers native `animation-timeline: view()`.
6. **Toast drag law.** While a touch owns a toast, its entrance animation is suspended
   (`animation: none`) and the phase rules (`data-drag-phase`) own the transform; a cancelled swipe
   keeps `data-dragging` so the entrance cannot replay.
7. **App corner law.** The 22 px card corner on iOS uses `borderCurve: "continuous"` (the OS
   squircle); the radius token stays 22, Android renders the same value as an arc.
8. **Formatter law.** Intl formatters are built once behind a lazy cache and reused; never construct
   one inside a row render or a per-minute helper (`js-hoist-intl`). Guard construction with the
   same try/catch that owns the fallback.
