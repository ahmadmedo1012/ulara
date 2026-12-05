/**
 * mark.ts — the ULARA mark «أُلارا» — the single source of the mark's
 * GEOMETRY. The <Logo> component (./Logo.tsx) renders it; the static
 * twins (public/brand, favicon, app icons, OG) are built from the same
 * numbers (scripts/brand/build-app-icons.mjs parses this file), and the
 * brand pin test (frontend/tests/unit/r323-brand-system.test.ts) holds
 * them together. Never edit one without the other.
 *
 * CONSTRUCTION (64-unit grid, viewBox 0 0 64 64), from the official kit:
 *  · the vessel: the letter U opened upward, ONE round-capped ink stroke,
 *    10 units wide — the left stem is shorter than the right stem (it
 *    ends at y=13, the right one at y=32 where the star sits above it);
 *  · ONE amber star, 5 points, tilted -10 degrees, seated at the top right
 *    (50.5, 14.5) with a 3-unit round-joined outline of its own colour.
 *
 * COLOURS: ink #1E1A3C (dark: #EFE9FF) · gold #F29A1F (dark: #F7B34A) ·
 * paper #FBF6EC. In the app the ink rides currentColor and the star rides
 * var(--gold); tokens re-key both per theme, so the mark themes without
 * props (the dark pair is the kit's dark variant).
 */

/** The mark's own viewBox (the 64-unit grid). */
export const MARK_VIEWBOX = '0 0 64 64';

/** The vessel as ONE open stroke: left stem down, the bowl, right stem up. */
export const MARK_VESSEL_PATH = 'M15 13V36Q15 52 32 52Q49 52 49 36V32';

/** The vessel's stroke width in grid units (proportional, never non-scaling). */
export const MARK_VESSEL_STROKE = 10;

/** The star: a 5-point outline centred on its own origin. */
export const MARK_STAR_PATH =
  'M0.00 -11.50 L3.23 -4.45 L10.94 -3.55 L5.23 1.70 L6.76 9.30 L0.00 5.50 L-6.76 9.30 L-5.23 1.70 L-10.94 -3.55 L-3.23 -4.45Z';

/** The star's seat in the grid and its tilt. */
export const MARK_STAR = { x: 50.5, y: 14.5, rotate: -10, stroke: 3 } as const;

/** The mark's construction ink box inside the 64 viewBox (stroke included). */
export const MARK_INK = { x: 10, y: 3, w: 52, h: 54 } as const;

/** The literal brand colours (light, dark) — Ink & Lapis (r397). */
export const MARK_COLORS = {
  ink: '#0E1020',
  inkDark: '#F1EADB',
  gold: '#C9A24B',
  goldDark: '#D8B65A',
  paper: '#F6F0E4',
} as const;
