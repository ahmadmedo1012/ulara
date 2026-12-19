/** The r397 radius scale (tokens --r-xs … --r-full). The r319 sheet-era
 *  square grammar (radius 0) is retired; every surface radius must sit on
 *  this scale, never an off-scale literal. Keep in step with
 *  src/styles/tokens/tokens.generated.css.
 *  r451b re-key (the v2 soft-precise ladder): the r369-era rungs
 *  10/14/20/22/24/28 are gone — the shipped canon is 4/6/8/12/16/9999
 *  ("micro-chips 4/6, controls 8, cards 12, sheets 16, pills 9999" per
 *  the v2 contract). The rowlist/card failures the r319 journeys
 *  reported after the re-key were this stale fixture, not markup
 *  drift: the rowlist rides --r-lg = 12px, on the scale. */
export const R369_RADII = ['4px', '6px', '8px', '12px', '16px', '9999px', '999px'] as const;
// '999px' — the WORLD contract's pill rung (--w-r-pill, world-contract.css
// is byte-pinned across the four lanes). The world sheet retargets the
// shared chip/seat surfaces onto it, so a pill on a world surface
// measures 999px while a legacy --r-full circle still measures 9999px.
// Both are contract values; neither is an off-scale literal.
