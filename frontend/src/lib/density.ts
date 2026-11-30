/**
 * density — the shared crowding arithmetic for the D05 sweep upgrade (r379).
 *
 * The role shells (.has-shell) scroll an INNER container (`.content`),
 * never the document: `document.documentElement.scrollHeight` reads the
 * viewport height (~844) on every role page, so the old sweep was blind to
 * crowding there. This module is the ONE place that decides
 *
 *   · which scroller is the page (`.content` when the shell mounts,
 *     otherwise the document — the same rule as
 *     components/layout/scrollEngine.ts `useScrollGeometry`);
 *   · how tall the page really is, in screens;
 *   · how dense one screen is (elements per screen, text blocks per
 *     viewport, the tightest inter-block gap in the first screen);
 *   · which routes count as crowded (the P2 `DENSITY_CROWDING` lens).
 *
 * The in-page probes (docs/redesign/r376/probe-page.js and the
 * DENSITY_SRC string in scripts/audit/p4/sweep.ts) implement the
 * MEASUREMENT inline (plain-JS strings that survive the tsx/esbuild
 * `__name` rewrite); every DECISION — container choice, screening,
 * thresholds, ranking — lives here so the probes, the sweep
 * aggregators and the unit pins cannot drift apart. check-meta.mjs
 * carries the same constants as plain numbers (Node cannot import this
 * module without a loader; the constants are marked with this file's
 * name at each copy site).
 *
 * All helpers are pure (numbers and rects in, numbers out) except the
 * two `find*` queries, which take a Document and are jsdom-testable.
 */

/** The scroller the measurement reads: the shell's inner `.content`, or
 * the document on guest pages. */
export type ScrollContainerKind = 'content' | 'document';

/**
 * Crowding thresholds. A page is crowded when ANY of these fires.
 * Chosen from first principles (phone-first, 390×844):
 *
 *   · 22 text blocks per viewport — an Arabic body line at 15px/1.6 is
 *     ~24px + a breathing paragraph gap ≈ 36px, so 22 blocks fill a
 *     whole screen with one line each and no air. A screen of dense
 *     text is exactly the surface WP5 is meant to split with the spine.
 *   · 70 elements per screen — dashboards stay under ~50 with calm
 *     cards; past 70 the screen stacks controls faster than the eye
 *     can pace them.
 *
 * `minGapPx` (the tightest first-screen ink gap) is a REPORTED triage
 * number, never a crowding verdict: line-stacked components (a KPI
 * number over its label with no margin) read 0px by design on pages
 * whose averages are calm (measured: /admin/dashboard @390 — 9.6
 * text/viewport, 61 elements/screen, gap 0). Flagging on the gap
 * alone would call every KPI page crowded.
 *
 * These are lenses, not gates: the sweeps report every route's numbers
 * in `density-*.json` and only the crowded subset rides the P2
 * inventory. Short pages (fit on one screen) are judged on a full
 * viewport, never inflated by a fractional screen count.
 */
export const CROWD_TEXT_BLOCKS_PER_VIEWPORT = 22;
export const CROWD_ELEMENTS_PER_SCREEN = 70;

/* ── container choice ───────────────────────────────────────────── */

/** Find the shell's inner scroller the way scrollEngine does: the
 * `.content` inside `.has-shell` first (AppShell's own nesting), a
 * bare `.content` second, otherwise no shell element (document). */
export function findScrollContainer(doc: Document): HTMLElement | null {
  return (
    (doc.querySelector('.has-shell .content') as HTMLElement | null) ??
    (doc.querySelector('.content') as HTMLElement | null)
  );
}

/** The content subtree the density walk counts in: `.content-inner`
 * (AppShell's page mount), then `main`, then the body. Chrome (sidebar,
 * topbar, bottom dock) lives outside this scope so fixed navigation
 * never inflates a page's density. */
export function findContentScope(doc: Document): HTMLElement {
  return (
    (doc.querySelector('.content-inner') as HTMLElement | null) ??
    (doc.querySelector('main') as HTMLElement | null) ??
    doc.body
  );
}

export interface ContainerGeometry {
  kind: ScrollContainerKind;
  scrollHeight: number;
  clientHeight: number;
  /** scrollHeight / clientHeight, 2dp. Fractional for short pages —
   * density math uses `screensEffective` instead so a half-screen
   * page is judged on a whole viewport. */
  screens: number;
  /** Math.max(1, screens): the divisor for per-screen averages. */
  screensEffective: number;
  /** The document's own height, kept for audit (roles read the shell's
   * ~844 here — that blindness is the defect D05 closes). */
  docScrollHeight: number;
}

/**
 * Pick the page's scroller from measured geometry. `hasShell` means the
 * in-page probe found a `.content` element; the shell's own
 * scrollHeight/clientHeight win even when the document is taller (the
 * shell bounds the document to the viewport — layout.css's one-row
 * contract). A shell element with no height yet falls back to the
 * document (jsdom, empty mount) rather than reporting 0 screens.
 */
export function resolveContainerGeometry(input: {
  hasShell: boolean;
  shellScrollHeight: number;
  shellClientHeight: number;
  docScrollHeight: number;
  docClientHeight: number;
}): ContainerGeometry {
  const { hasShell, shellScrollHeight, shellClientHeight, docScrollHeight, docClientHeight } = input;
  const useShell = hasShell && shellScrollHeight > 0 && shellClientHeight > 0;
  const scrollHeight = useShell ? shellScrollHeight : docScrollHeight;
  const clientHeight = Math.max(1, useShell ? shellClientHeight : docClientHeight || 1);
  const screensRaw = scrollHeight / clientHeight;
  const screens = Math.round(screensRaw * 100) / 100;
  return {
    kind: useShell ? 'content' : 'document',
    scrollHeight,
    clientHeight,
    screens,
    screensEffective: Math.max(1, screens),
    docScrollHeight,
  };
}

/* ── density arithmetic ─────────────────────────────────────────── */

export interface DensityInput {
  /** Visible content elements (size ≥ 8px, not hidden) in the scope. */
  elementCountTotal: number;
  /** Distinct visible text-parent blocks in the scope. */
  textBlockCountTotal: number;
  /** The container's scrollHeight / clientHeight (see
   * resolveContainerGeometry). */
  scrollHeight: number;
  clientHeight: number;
  /** Tightest inter-block gap in the first screen (px, ≥ 0), or null
   * when fewer than two blocks intersect that screen. */
  minGapPx: number | null;
  /** Text blocks intersecting the first screen. */
  textBlocksFirstScreen: number;
}

export interface DensityMetrics {
  screens: number;
  screensEffective: number;
  elementsPerScreen: number;
  textBlocksPerViewport: number;
  minGapPx: number | null;
  textBlocksFirstScreen: number;
  crowded: boolean;
  crowdedReasons: string[];
}

/** Average the totals over the effective screen count and apply the
 * thresholds. Rows are rounded for JSON/CSV stability; the crowded
 * decision reads the unrounded values. */
export function computeDensity(input: DensityInput): DensityMetrics {
  const clientHeight = Math.max(1, input.clientHeight);
  const screensRaw = Math.max(0, input.scrollHeight) / clientHeight;
  const screens = Math.round(screensRaw * 100) / 100;
  const screensEffective = Math.max(1, screens);
  const elementsPerScreenRaw = Math.max(0, input.elementCountTotal) / screensEffective;
  const textBlocksPerViewportRaw = Math.max(0, input.textBlockCountTotal) / screensEffective;
  const reasons: string[] = [];
  if (textBlocksPerViewportRaw >= CROWD_TEXT_BLOCKS_PER_VIEWPORT) {
    reasons.push(
      `text ${textBlocksPerViewportRaw.toFixed(1)}/viewport ≥ ${CROWD_TEXT_BLOCKS_PER_VIEWPORT}`,
    );
  }
  if (elementsPerScreenRaw >= CROWD_ELEMENTS_PER_SCREEN) {
    reasons.push(
      `elements ${elementsPerScreenRaw.toFixed(1)}/screen ≥ ${CROWD_ELEMENTS_PER_SCREEN}`,
    );
  }
  /* minGapPx stays a reported metric only (see the threshold note) —
   * line-stacked components read 0px by design. */
  return {
    screens,
    screensEffective,
    elementsPerScreen: Math.round(elementsPerScreenRaw),
    textBlocksPerViewport: Math.round(textBlocksPerViewportRaw * 10) / 10,
    minGapPx: input.minGapPx,
    textBlocksFirstScreen: input.textBlocksFirstScreen,
    crowded: reasons.length > 0,
    crowdedReasons: reasons,
  };
}

/**
 * The tightest vertical gap between successive blocks in the first
 * screen. `rects` are viewport-relative `{top, bottom}` pairs: the
 * INK UNIONS of distinct text-parent blocks (the probe's text walk,
 * deduplicated by parent — the union of a block's unclipped text-line
 * rects). Ink, not container boxes, so stacked list rows read their
 * real text-to-text spacing (padding) instead of a box gap of 0. Only
 * blocks intersecting the first-screen band
 * [0, viewportHeight] count. A cursor walk measures each block's gap
 * against the deepest bottom seen so far, and only NON-NEGATIVE gaps
 * count: a text parent nested inside a block (a span inside a <p>) or
 * any overlapping pair is not an air gap, and the collision detectors
 * own the finer geometry. Returns null when fewer than two blocks
 * intersect the band, or when every pair overlaps — either way there
 * is no honest gap to judge.
 */
export function minGapFromRects(
  rects: { top: number; bottom: number }[],
  viewportHeight: number,
): { minGapPx: number | null; blocksInScreen: number } {
  const band = rects
    .filter((r) => r.bottom > 0 && r.top < viewportHeight && r.bottom - r.top >= 2)
    .sort((a, b) => a.top - b.top);
  if (band.length < 2) return { minGapPx: null, blocksInScreen: band.length };
  let min = Infinity;
  let cursor = -Infinity;
  for (const r of band) {
    const gap = r.top - cursor;
    if (cursor !== -Infinity && gap >= 0 && gap < min) min = gap;
    if (r.bottom > cursor) cursor = r.bottom;
  }
  if (min === Infinity) return { minGapPx: null, blocksInScreen: band.length };
  return { minGapPx: Math.round(min), blocksInScreen: band.length };
}

/**
 * Rank per-route density records into the report's two ends: the most
 * crowded (highest text blocks per viewport first) and the emptiest
 * (lowest first). Ties break on elements per screen so the ordering is
 * deterministic across runs. Generic over the record shape so both
 * sweep aggregators (p4's `density-<lane>.json`, r376's report) reuse
 * the same comparison.
 */
export function rankByCrowding<T extends {
  textBlocksPerViewport: number;
  elementsPerScreen: number;
}>(records: T[]): { crowded: T[]; empty: T[] } {
  const byCrowding = (a: T, b: T) =>
    b.textBlocksPerViewport - a.textBlocksPerViewport ||
    b.elementsPerScreen - a.elementsPerScreen;
  const sorted = [...records].sort(byCrowding);
  const crowded = sorted.slice(0, 10);
  const empty = [...records].sort((a, b) =>
    a.textBlocksPerViewport - b.textBlocksPerViewport ||
    a.elementsPerScreen - b.elementsPerScreen,
  ).slice(0, 10);
  return { crowded, empty };
}
