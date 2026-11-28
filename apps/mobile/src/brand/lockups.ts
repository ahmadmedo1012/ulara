/**
 * lockups.ts — the lockup compositions of the official kit: the mark + the
 * wordmark outlines placed on shared canvases. The Arabic reading puts the
 * mark on the RIGHT and the word on the LEFT (the eye hits the mark first).
 * Numbers are the kit's own (ulara-lockup.svg / ulara-stacked.svg).
 *
 * Clear space (half the mark height) and minimum sizes are CONSUMER rules
 * (docs/redesign/r323/brand/BRAND.md, rendered on /__brand); they are never
 * baked into these viewBoxes.
 */

/** Horizontal lockup: canvas 131.51 x 64, word left, mark right. */
export const LOCKUP = {
  viewBox: '0 0 131.51 64',
  w: 131.51,
  h: 64,
  ar: { x: 2.29, y: 50.4, scale: 0.03005 },
  mark: { x: 63.51, y: 0 },
} as const;

/** Stacked: canvas 220 x 272, mark (x2) over the Arabic word over ULARA. */
export const STACKED = {
  viewBox: '0 0 220 272',
  w: 220,
  h: 272,
  /** the mark is drawn at scale 2 (128 px tall on this canvas) */
  markScale: 2,
  mark: { x: 46, y: 6 },
  ar: { x: 79.39, y: 196.08, scale: 0.03919 },
  latin: { x: 61.59, y: 255.44, scale: 0.0312 },
} as const;

/** The wordmark alone: a margin of 20 units around the Arabic ink box. */
export const WORDMARK_VIEWBOX = '37 -1298 1488 1571';
