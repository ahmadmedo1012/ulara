/**
 * scrollEngine — unit pins (r378 WP1, D04).
 *
 * The engine extracted from the landing (`components/landing/r369`)
 * must keep the landing's contracts verbatim while serving the whole
 * product (public pages + the app shell's `.content` scroller):
 *
 *   1. window progress reads scrollY/scrollHeight/innerHeight, clamps
 *      to 0..1 and quantises when `steps` > 0 (React re-renders only
 *      on step changes);
 *   2. element progress derives from the ELEMENT's geometry (the
 *      shell's `.content` — the window never scrolls there);
 *   3. the rail writer goes straight to the DOM (transform), never
 *      through React state, for the window AND for an element;
 *   4. the active-section observer re-arms when the node-set closure
 *      changes, and reports the LAST intersecting node's index;
 *   5. degenerate scrollers (no overflow) read 0 — never NaN, never a
 *      divide-by-zero.
 *
 * jsdom ships no layout: scrollY/scrollHeight/innerHeight are stubbed
 * per test with configurable getters (the ScrollProgress-test idiom of
 * stubbing the BROWSER API, never app code).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { useCallback } from 'react';

import {
  scrollProgressValue,
  useActiveSection,
  useElementScrollProgress,
  useRailFill,
  useScrollGeometry,
  useScrollProgress,
} from '../../src/components/layout/scrollEngine';

/* ── geometry stubs ─────────────────────────────────────────────── */

function stubWindow({ scrollY = 0, scrollHeight = 2000, innerHeight = 800 }) {
  Object.defineProperty(window, 'scrollY', { value: scrollY, configurable: true, writable: true });
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    value: scrollHeight, configurable: true, writable: true,
  });
  Object.defineProperty(window, 'innerHeight', { value: innerHeight, configurable: true, writable: true });
}

function stubScroller(el: HTMLElement, { scrollTop = 0, scrollHeight = 2000, clientHeight = 800 }) {
  Object.defineProperty(el, 'scrollTop', { value: scrollTop, configurable: true, writable: true });
  Object.defineProperty(el, 'scrollHeight', { value: scrollHeight, configurable: true, writable: true });
  Object.defineProperty(el, 'clientHeight', { value: clientHeight, configurable: true, writable: true });
}

/* ── probe components ───────────────────────────────────────────── */

let lastWindowProgress = -1;
function WindowProgressProbe({ steps = 0 }: { steps?: number }) {
  lastWindowProgress = useScrollProgress(steps);
  return null;
}

let lastElementProgress = -1;
function ElementProgressProbe({ target, steps = 0 }: { target: HTMLElement | null; steps?: number }) {
  lastElementProgress = useElementScrollProgress(target, steps);
  return null;
}

function RailProbe({ target }: { target: HTMLElement | null }) {
  const attach = useRailFill(target);
  return <span data-testid="rail-fill" ref={attach} />;
}

let lastActive = -1;
function ActiveProbe({ nodes }: { nodes: () => HTMLElement[] }) {
  lastActive = useActiveSection(nodes);
  return null;
}

let lastGeometry: { scrollHeight: number; clientHeight: number } | null = null;
function GeometryProbe({ target }: { target: HTMLElement | null }) {
  lastGeometry = useScrollGeometry(target);
  return null;
}

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/* ── 5. the pure reader ─────────────────────────────────────────── */

describe('scrollProgressValue (the pure reader)', () => {
  it('maps scrollTop to 0..1 and clamps both ends', () => {
    expect(scrollProgressValue(0, 2000, 800)).toBe(0);
    expect(scrollProgressValue(600, 2000, 800)).toBe(0.5);
    expect(scrollProgressValue(5000, 2000, 800)).toBe(1);
    expect(scrollProgressValue(-50, 2000, 800)).toBe(0);
  });

  it('a degenerate scroller (no overflow) reads 0, never NaN', () => {
    expect(scrollProgressValue(0, 800, 800)).toBe(0);
    expect(scrollProgressValue(10, 100, 800)).toBe(0);
  });
});

/* ── 1. window progress ─────────────────────────────────────────── */

describe('useScrollProgress (window)', () => {
  it('reads the initial position synchronously on mount', () => {
    stubWindow({ scrollY: 600, scrollHeight: 2000, innerHeight: 800 });
    render(<WindowProgressProbe />);
    expect(lastWindowProgress).toBe(0.5);
  });

  it('follows the scroll: one rAF-throttled listener updates the value', async () => {
    stubWindow({ scrollY: 0, scrollHeight: 2000, innerHeight: 800 });
    render(<WindowProgressProbe />);
    expect(lastWindowProgress).toBe(0);
    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 1200, configurable: true, writable: true });
      window.dispatchEvent(new Event('scroll'));
    });
    await waitFor(() => expect(lastWindowProgress).toBe(1));
  });

  it('quantises to steps — the value moves only when the step moves', async () => {
    stubWindow({ scrollY: 0, scrollHeight: 3000, innerHeight: 1000 }); // max 2000
    render(<WindowProgressProbe steps={3} />);
    expect(lastWindowProgress).toBe(0);
    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 333, configurable: true, writable: true }); // 0.1665 → step 0
      window.dispatchEvent(new Event('scroll'));
    });
    await waitFor(() => expect(lastWindowProgress).toBe(0));
    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 1340, configurable: true, writable: true }); // 0.67 → step 2/3
      window.dispatchEvent(new Event('scroll'));
    });
    await waitFor(() => expect(lastWindowProgress).toBeCloseTo(2 / 3, 5));
  });

  it('removes its listeners on unmount (no leak onto the next page)', async () => {
    stubWindow({ scrollY: 0, scrollHeight: 2000, innerHeight: 800 });
    const { unmount } = render(<WindowProgressProbe />);
    unmount();
    lastWindowProgress = -1;
    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 1200, configurable: true, writable: true });
      window.dispatchEvent(new Event('scroll'));
    });
    await new Promise((r) => setTimeout(r, 40));
    expect(lastWindowProgress).toBe(-1);
  });
});

/* ── 2. element progress (the shell's .content) ─────────────────── */

describe('useElementScrollProgress (element scroller)', () => {
  it('derives progress from the ELEMENT geometry, not the window', async () => {
    stubWindow({ scrollY: 999, scrollHeight: 5000, innerHeight: 800 }); // the window lies
    const scroller = document.createElement('div');
    stubScroller(scroller, { scrollTop: 0, scrollHeight: 2000, clientHeight: 800 });
    document.body.appendChild(scroller);
    try {
      const { rerender } = render(<ElementProgressProbe target={scroller} />);
      expect(lastElementProgress).toBe(0);
      act(() => {
        Object.defineProperty(scroller, 'scrollTop', { value: 600, configurable: true, writable: true });
        scroller.dispatchEvent(new Event('scroll'));
      });
      await waitFor(() => expect(lastElementProgress).toBe(0.5));
      // a null target freezes the last value (no listener, no updates —
      // the spine never sees this direction in production: null → element)
      rerender(<ElementProgressProbe target={null} />);
      expect(lastElementProgress).toBe(0.5);
    } finally {
      scroller.remove();
    }
  });
});

/* ── 3. the rail writer (DOM-direct) ────────────────────────────── */

describe('useRailFill (DOM-direct, no React state)', () => {
  it('writes scaleX straight to the fill element for the window', async () => {
    stubWindow({ scrollY: 0, scrollHeight: 2000, innerHeight: 800 }); // max 1200
    render(<RailProbe target={null} />);
    const fill = screen.getByTestId('rail-fill');
    expect(fill.style.transform).toBe('scaleX(0)');
    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 600, configurable: true, writable: true }); // 0.5
      window.dispatchEvent(new Event('scroll'));
    });
    await waitFor(() => expect(fill.style.transform).toBe('scaleX(0.5)'));
  });

  it('writes scaleX for an element scroller (the .content retarget)', async () => {
    const scroller = document.createElement('div');
    stubScroller(scroller, { scrollTop: 0, scrollHeight: 2000, clientHeight: 800 }); // max 1200
    document.body.appendChild(scroller);
    try {
      render(<RailProbe target={scroller} />);
      const fill = screen.getByTestId('rail-fill');
      expect(fill.style.transform).toBe('scaleX(0)');
      act(() => {
        Object.defineProperty(scroller, 'scrollTop', { value: 600, configurable: true, writable: true }); // 0.5
        scroller.dispatchEvent(new Event('scroll'));
      });
      await waitFor(() => expect(fill.style.transform).toBe('scaleX(0.5)'));
    } finally {
      scroller.remove();
    }
  });
});

/* ── 4. the active-section observer ─────────────────────────────── */

describe('useActiveSection (the 45% line observer)', () => {
  function stubIo() {
    const instances: Array<{ cb: IntersectionObserverCallback; observed: Element[] }> = [];
    class IntersectionObserverStub {
      observed: Element[] = [];
      constructor(cb: IntersectionObserverCallback) {
        instances.push({ cb, observed: this.observed });
      }
      observe(t: Element) { this.observed.push(t); }
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('IntersectionObserver', IntersectionObserverStub as unknown as typeof IntersectionObserver);
    return instances;
  }

  it('reports the LAST intersecting node of the observed set', async () => {
    const instances = stubIo();
    const a = document.createElement('section');
    const b = document.createElement('section');
    render(<ActiveProbe nodes={() => [a, b]} />);
    await waitFor(() => expect(instances.length).toBeGreaterThan(0));
    expect(instances[0]!.observed).toEqual([a, b]);
    await act(async () => {
      instances[0]!.cb(
        [
          { target: b, isIntersecting: true } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
    });
    expect(lastActive).toBe(1);
    // scrolling back up: the earlier band crossing wins again
    await act(async () => {
      instances[0]!.cb(
        [
          { target: a, isIntersecting: true } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
    });
    expect(lastActive).toBe(0);
  });

  it('re-arms when the node-set closure changes (a spine rescan)', async () => {
    const instances = stubIo();
    const a = document.createElement('section');
    const b = document.createElement('section');
    // the consumer's shape: a memoized closure whose identity rides the
    // node SET (ScrollSpine's useMemo over its collected sections)
    const Probe = ({ nodes }: { nodes: HTMLElement[] }) => {
      const select = useCallback(() => nodes, [nodes]);
      lastActive = useActiveSection(select);
      return null;
    };
    const set1 = [a];
    const { rerender } = render(<Probe nodes={set1} />);
    await waitFor(() => expect(instances.length).toBe(1));
    // a re-render with the SAME set (same array identity — a spine that
    // re-collected the same DOM) keeps the observer: no churn
    rerender(<Probe nodes={set1} />);
    rerender(<Probe nodes={set1} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(instances.length).toBe(1);
    // a new node-set (a rescan after a lazy chunk lands) re-arms exactly once
    rerender(<Probe nodes={[a, b]} />);
    await waitFor(() => expect(instances.length).toBe(2));
    expect(instances[1]!.observed).toEqual([a, b]);
  });

  it('no IntersectionObserver (very old engines): stays 0, never throws', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<ActiveProbe nodes={() => [document.createElement('section')]} />);
    expect(lastActive).toBe(0);
  });
});

/* ── geometry (is the surface long enough for a spine?) ─────────── */

describe('useScrollGeometry', () => {
  it('measures the window when no target is given', async () => {
    stubWindow({ scrollHeight: 5600, innerHeight: 800 });
    render(<GeometryProbe target={null} />);
    await waitFor(() => expect(lastGeometry).toEqual({ scrollHeight: 5600, clientHeight: 800 }));
  });

  it('measures the element scroller when one is given', async () => {
    const scroller = document.createElement('div');
    stubScroller(scroller, { scrollHeight: 3000, clientHeight: 750 });
    document.body.appendChild(scroller);
    try {
      render(<GeometryProbe target={scroller} />);
      await waitFor(() => expect(lastGeometry).toEqual({ scrollHeight: 3000, clientHeight: 750 }));
    } finally {
      scroller.remove();
    }
  });
});
