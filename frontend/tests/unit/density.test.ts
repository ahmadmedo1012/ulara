/**
 * density — unit pins (r379, D05).
 *
 * The shared crowding arithmetic behind the D05 sweep upgrade must keep
 * these contracts without a real browser:
 *
 *   1. THE CONTAINER RULE — a mounted `.content` wins over the document
 *      (the role shell scrolls inside, the document reads viewport
 *      height); without a shell the document is the page;
 *   2. HONEST SCREENS — a half-screen page divides by a whole viewport
 *      (never inflated), a 5-screen page divides by five;
 *   3. CROWDING THRESHOLDS — 22 text blocks/viewport, 70 elements/screen,
 *      or a <4px tightest gap with ≥4 first-screen blocks each flag
 *      crowded; calm screens never flag;
 *   4. GAP MATH — only first-screen blocks count, overlaps read 0, a
 *      lone block reports no gap;
 *   5. RANKING — deterministic top/bottom slices for the per-route
 *      crowding report.
 *
 * jsdom is enough: container queries run against a hand-built DOM, the
 * rest is pure number/rect math.
 */
import { describe, expect, it } from 'vitest';

import {
  CROWD_ELEMENTS_PER_SCREEN,
  CROWD_TEXT_BLOCKS_PER_VIEWPORT,
  computeDensity,
  findContentScope,
  findScrollContainer,
  minGapFromRects,
  rankByCrowding,
  resolveContainerGeometry,
  type ContainerGeometry,
  type DensityInput,
  type DensityMetrics,
  type ScrollContainerKind,
} from '../../src/lib/density';

describe('resolveContainerGeometry — the container rule', () => {
  it('reads the shell when a .content is mounted (role pages)', () => {
    const g: ContainerGeometry = resolveContainerGeometry({
      hasShell: true,
      shellScrollHeight: 4200,
      shellClientHeight: 840,
      docScrollHeight: 844,
      docClientHeight: 844,
    });
    const kind: ScrollContainerKind = g.kind;
    expect(kind).toBe('content');
    expect(g.scrollHeight).toBe(4200);
    expect(g.screens).toBe(5);
    expect(g.docScrollHeight).toBe(844);
  });

  it('reads the document on guest pages (no shell)', () => {
    const doc: ContainerGeometry = resolveContainerGeometry({
      hasShell: false,
      shellScrollHeight: 0,
      shellClientHeight: 0,
      docScrollHeight: 6519,
      docClientHeight: 844,
    });
    expect(doc.kind).toBe('document');
    expect(doc.screens).toBeCloseTo(7.73, 1);
  });

  it('falls back to the document when the shell has no height yet', () => {
    const g = resolveContainerGeometry({
      hasShell: true,
      shellScrollHeight: 0,
      shellClientHeight: 0,
      docScrollHeight: 1800,
      docClientHeight: 900,
    });
    expect(g.kind).toBe('document');
    expect(g.screensEffective).toBe(2);
  });

  it('judges short pages on a whole viewport, never a fraction', () => {
    const g = resolveContainerGeometry({
      hasShell: false,
      shellScrollHeight: 0,
      shellClientHeight: 0,
      docScrollHeight: 422,
      docClientHeight: 844,
    });
    expect(g.screens).toBe(0.5);
    expect(g.screensEffective).toBe(1);
  });
});

describe('findScrollContainer / findContentScope', () => {
  it('prefers .has-shell .content over a bare .content', () => {
    document.body.innerHTML =
      '<div class="has-shell"><main><div class="content">A</div></main></div><div class="content">B</div>';
    expect(findScrollContainer(document)?.textContent).toBe('A');
    document.body.innerHTML = '';
  });

  it('finds a bare .content without a shell', () => {
    document.body.innerHTML = '<div class="content">solo</div>';
    expect(findScrollContainer(document)?.textContent).toBe('solo');
    document.body.innerHTML = '';
  });

  it('returns null on guest pages', () => {
    document.body.innerHTML = '<main><p>hi</p></main>';
    expect(findScrollContainer(document)).toBeNull();
    document.body.innerHTML = '';
  });

  it('scopes the density walk to .content-inner, then main, then body', () => {
    document.body.innerHTML =
      '<div class="content"><div class="content-inner">PAGE</div></div>';
    expect(findContentScope(document).textContent).toBe('PAGE');
    document.body.innerHTML = '<main>MAIN</main>';
    expect(findContentScope(document).tagName).toBe('MAIN');
    document.body.innerHTML = '<p>BODY</p>';
    expect(findContentScope(document)).toBe(document.body);
    document.body.innerHTML = '';
  });
});

describe('computeDensity — thresholds', () => {
  /* The canon thresholds, imported (not copied): a pin that drifts from
   * src/lib/density.ts fails here instead of silently re-tuning. The
   * interface/type imports below are the same canon — knip sees every
   * density export consumed by this entry (no zero-importer exports). */
  const calm: DensityInput = {
    elementCountTotal: 40,
    textBlockCountTotal: 12,
    scrollHeight: 1688,
    clientHeight: 844,
    minGapPx: 12,
    textBlocksFirstScreen: 6,
  };

  it('pins the canon threshold values (22 text / 70 elements)', () => {
    expect(CROWD_TEXT_BLOCKS_PER_VIEWPORT).toBe(22);
    expect(CROWD_ELEMENTS_PER_SCREEN).toBe(70);
  });

  it('flags exactly at the canon thresholds and stays calm just below', () => {
    // 2 screens: threshold counts are the per-screen canon doubled.
    const atText: DensityInput = {
      ...calm,
      textBlockCountTotal: CROWD_TEXT_BLOCKS_PER_VIEWPORT * 2,
    };
    const belowText: DensityInput = {
      ...calm,
      textBlockCountTotal: CROWD_TEXT_BLOCKS_PER_VIEWPORT * 2 - 1,
    };
    const atElements: DensityInput = {
      ...calm,
      elementCountTotal: CROWD_ELEMENTS_PER_SCREEN * 2,
    };
    const belowElements: DensityInput = {
      ...calm,
      elementCountTotal: CROWD_ELEMENTS_PER_SCREEN * 2 - 1,
    };
    const mAtText: DensityMetrics = computeDensity(atText);
    const mBelowText: DensityMetrics = computeDensity(belowText);
    const mAtElements: DensityMetrics = computeDensity(atElements);
    const mBelowElements: DensityMetrics = computeDensity(belowElements);
    expect(mAtText.textBlocksPerViewport).toBe(CROWD_TEXT_BLOCKS_PER_VIEWPORT);
    expect(mAtText.crowded).toBe(true);
    expect(mBelowText.crowded).toBe(false);
    expect(mAtElements.elementsPerScreen).toBe(CROWD_ELEMENTS_PER_SCREEN);
    expect(mAtElements.crowded).toBe(true);
    expect(mBelowElements.crowded).toBe(false);
  });

  it('does not flag a calm two-screen page', () => {
    const m = computeDensity(calm);
    expect(m.screens).toBe(2);
    expect(m.elementsPerScreen).toBe(20);
    expect(m.textBlocksPerViewport).toBe(6);
    expect(m.crowded).toBe(false);
    expect(m.crowdedReasons).toEqual([]);
  });

  it('flags text density at 22 blocks per viewport', () => {
    const m = computeDensity({ ...calm, textBlockCountTotal: 44 });
    expect(m.textBlocksPerViewport).toBe(22);
    expect(m.crowded).toBe(true);
    expect(m.crowdedReasons.some((r) => r.includes('text '))).toBe(true);
  });

  it('flags element density at 70 per screen', () => {
    const m = computeDensity({ ...calm, elementCountTotal: 140 });
    expect(m.elementsPerScreen).toBe(70);
    expect(m.crowded).toBe(true);
    expect(m.crowdedReasons.some((r) => r.includes('elements '))).toBe(true);
  });

  it('never flags on the gap alone (KPI stacks read 0px by design)', () => {
    // Measured /admin/dashboard @390: 9.6 text/viewport, 61 elements,
    // gap 0 — calm averages over a designed number-over-label stack.
    const m = computeDensity({
      elementCountTotal: 133,
      textBlockCountTotal: 21,
      scrollHeight: 1837,
      clientHeight: 844,
      minGapPx: 0,
      textBlocksFirstScreen: 20,
    });
    expect(m.minGapPx).toBe(0);
    expect(m.crowded).toBe(false);
    const noGap = computeDensity({ ...calm, minGapPx: null });
    expect(noGap.crowded).toBe(false);
  });

  it('divides short pages by a whole viewport (no fractional inflation)', () => {
    const m = computeDensity({
      elementCountTotal: 21,
      textBlockCountTotal: 12,
      scrollHeight: 422,
      clientHeight: 844,
      minGapPx: 8,
      textBlocksFirstScreen: 6,
    });
    expect(m.screensEffective).toBe(1);
    expect(m.textBlocksPerViewport).toBe(12);
    expect(m.crowded).toBe(false);
  });
});

describe('minGapFromRects — first-screen gap math', () => {
  it('returns the tightest gap between first-screen blocks', () => {
    const r = minGapFromRects(
      [
        { top: 100, bottom: 130 },
        { top: 142, bottom: 180 },
        { top: 200, bottom: 240 },
      ],
      844,
    );
    expect(r.blocksInScreen).toBe(3);
    expect(r.minGapPx).toBe(12);
  });

  it('ignores blocks below the first screen', () => {
    const r = minGapFromRects(
      [
        { top: 100, bottom: 130 },
        { top: 142, bottom: 180 },
        { top: 2000, bottom: 2100 },
      ],
      844,
    );
    expect(r.blocksInScreen).toBe(2);
    expect(r.minGapPx).toBe(12);
  });

  it('reports no gap when every pair overlaps (nesting is not an air gap)', () => {
    const r = minGapFromRects(
      [
        { top: 100, bottom: 150 },
        { top: 120, bottom: 180 },
      ],
      844,
    );
    expect(r.minGapPx).toBeNull();
    expect(r.blocksInScreen).toBe(2);
  });

  it('sees past a nested parent to the next real gap', () => {
    // A span nested inside a <p> shares the paragraph's band; the next
    // block's gap is measured against the paragraph bottom, not the span.
    const r = minGapFromRects(
      [
        { top: 100, bottom: 140 },
        { top: 104, bottom: 112 },
        { top: 152, bottom: 180 },
      ],
      844,
    );
    expect(r.blocksInScreen).toBe(3);
    expect(r.minGapPx).toBe(12);
  });

  it('reports no gap for a lone first-screen block', () => {
    expect(minGapFromRects([{ top: 100, bottom: 130 }], 844)).toEqual({
      minGapPx: null,
      blocksInScreen: 1,
    });
    expect(minGapFromRects([], 844)).toEqual({ minGapPx: null, blocksInScreen: 0 });
  });
});

describe('rankByCrowding — the report ends', () => {
  it('slices crowded desc and empty asc, deterministically', () => {
    const recs = [
      { route: '/a', textBlocksPerViewport: 3, elementsPerScreen: 10 },
      { route: '/b', textBlocksPerViewport: 30, elementsPerScreen: 80 },
      { route: '/c', textBlocksPerViewport: 30, elementsPerScreen: 60 },
      { route: '/d', textBlocksPerViewport: 1, elementsPerScreen: 5 },
      { route: '/e', textBlocksPerViewport: 12, elementsPerScreen: 40 },
    ];
    const { crowded, empty } = rankByCrowding(recs);
    expect(crowded.map((r) => r.route).slice(0, 2)).toEqual(['/b', '/c']);
    expect(empty.map((r) => r.route).slice(0, 2)).toEqual(['/d', '/a']);
  });
});
