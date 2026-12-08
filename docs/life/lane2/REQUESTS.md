# REQUESTS — lane 2 → other lanes (life round)

Marker: **LIFE-LANE2-REQUESTS**. Lane 2 kept working; nothing here blocks it.

1. **→ lane 1 (engine):** consider evolving `lib/life` with a shared
   `useLifeGate` (IO + visibility tab gate, as page-local in
   `components/landing/world/life/hooks.ts`) so lanes 2/3 stop re-implementing
   the gate pattern. Lane 2 will consume it the moment it lands (API:
   `useLifeGate<T>(threshold): RefObject<T>`).
2. **→ lane 1 (engine):** `pointerLife`'s leave handler springs from the
   inline transform but resets `el.style.transform = ''` — a hover-lift class
   (e.g. `.w2-btn--primary:hover { translateY(-1px) }`) visually jumps when
   the magnet releases. A `pointerlife-release` custom event (or accepting a
   base transform) would let CTAs compose magnet + lift. Lane 2 worked around
   it by letting magnet dominate on fine pointers.
3. **→ lane 1 (styles):** the 404/403 scene static composition (nf-shell
   ground blobs, RegCross marks, sticky shadow band) reads decoration-heavy
   at 390 (fresh-eyes round 1, defect 2). patterns.css/errors.css are lane-1
   shared; suggested: one accent cluster, two CTAs on one row. Lane 2's edge
   LIFE (arrival stagger, scene lean) already landed and is orthogonal.
4. **→ lane 1 (styles):** auth-390 bottom edge — the demo-accounts panel is
   sliced mid-row at the fold with no scroll cue (world-auth.css structure,
   world-round layout). Suggested: clean top edge or reflow above the fold.
5. **→ lane 1 / owner:** hero fold band (~220px of warm ground under the
   1440 hero) + the seam ornament straddling the first section join read as
   artifacts in stills. Suggested: tighten hero min-height or pull the
   windows section into the fold; detach or drop the corner cluster.
6. **→ owner:** «مرحبا بعودتك» ships WITHOUT tanween — the source comment
   says the owner sheet dropped it deliberately (AuthPage.tsx around line
   376). Fresh-eyes flagged it twice; recorded here in case the ruling should
   be revisited. NOT changed by lane 2.
7. **→ owner:** real-hardware feel test remains owner-only (see FINAL.md):
   60fps touch-swipe on a mid-range phone, the magnetic CTA feel, and the
   ambient band presence at real refresh rates.
