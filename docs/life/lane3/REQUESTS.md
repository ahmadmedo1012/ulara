# LANE 3 — REQUESTS.md — needs outside the lane (written, never touched)

1. **Lane 1 — primitive passthrough for shared elements.** `RowItem` (components/patterns/
   RowList.tsx) renders fixed markup; lane 3 cannot tag a course row with a
   `view-transition-name` or inline style. REQUEST: an optional `style?: CSSProperties`
   (or `vtName?: string`) prop on `RowItem` so the course→detail shared-element
   transition can name the source row. Until then the P1 shared-element transition is
   blocked at the list end (detail page side is trivial).
2. **Lane 1 — magnet + press precedence in button recipes.** `pointerLife('magnet')`
   sets an inline transform that would override `.btn`'s `:active` press transform.
   REQUEST: a `.btn` modifier that composes both (press wins during active) so primary
   CTAs can lean toward the cursor without losing tactile feedback.
3. **Lane 1 — Life Lab (`/__design`) demo seat.** A lane-3 section (meter draw laws,
   cascade variants, exam press grammar) in the Life Lab would let the owner feel the
   springs without logging into a student account.
4. **Lane 1 — `--life-` tokens on the motion-tokens allowlist.** The contract tokens are
   the intended source; if the gate's allowlist is file-scoped, add
   `styles/tokens/life-contract.css` explicitly so future lane-3 sheets never trip it.
5. **Lane 2 — illustration API for empty states.** The doctrine's "empty-state scene
   turns toward the CTA" needs the illustrations' group/phase API to land with lane 2's
   pieces; lane 3 will wire `ambientLoop`/phase-shifted layers once it exists.
6. **Integrator — cell list in GATE-NOTES** for the pixel-check ratchet (entrance-window
   deltas only; settled frames identical).
7. **Lane 1 — contract RM block completeness** (review r1): the reduce block should also
   zero `--life-stagger-max` (the base.css RM belt rescues CSS today, but the contract
   block should be self-sufficient), and the `--life-ambient-breathe: 7s` value reads
   against the 9–26s ambient band comment — align or re-document. The contract is
   byte-identical in every lane, so lane 3 cannot touch it.
8. **Lane 1 — engine footguns before first consumers** (review r1, all currently
   unconsumed): `ambientLoop`'s wall-clock `t` jumps after offscreen/hidden pauses
   (freeze the clock while paused); `useStaggerIn` is the one fail-closed path (inline
   `opacity: 0` before reveal) and captures items once (late-mounted rows never join);
   `useCountUp` re-arms if `format` is an unstable inline arrow; `springTo`'s
   reduced-motion fallback cannot finalize `PropertyIndexedKeyframes` and falls back to
   the banned `ease-out` keyword when the token is missing.
9. **Lane 1 — page-enter composition adjudication** (review r1): lane 3 suppresses the
   generic `.content-inner > *` page-enter fade ONLY on pages that own LIFE groups
   (scoped `:has([data-life-reveal])` override in the lane sheet; polish.css untouched).
   The doctrine's one-entrance-per-container wins over the generic root fade on those
   pages. If lane 1 prefers the root fade everywhere, the alternative is delaying every
   cascade past the 160ms fade — lane 3 recommends the suppression.
10. **Lane 1 — world-sheet origin idiom** (review r1, fixed by lane 3 in its own file):
    `styles/student/world.css` used the invalid `transform-origin: inline-start`
    (computed to `center`) on both meter fills — lane 3 repaired it to the physical
    origin + `[dir=ltr]` twin idiom that `.oex-time-rail`/`.vpc-*` already use. Any
    other sheet carrying `inline-start` origins deserves the same sweep.
