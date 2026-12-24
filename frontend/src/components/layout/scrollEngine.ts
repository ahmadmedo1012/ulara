/**
 * scrollEngine — the ONE scroll-reading engine for every long surface.
 *
 * r378 WP1 (D04): extracted verbatim from the landing's r369/r374 engine
 * (`components/landing/r369/index.tsx`) so the whole product shares it
 * instead of duplicating it. The landing keeps its own presentation
 * (ScrollRail / StageNav / SectionIndex); this module owns the physics:
 *
 *   · ONE passive scroll listener per surface, rAF-throttled, reading a
 *     single number (0 → 1). No element polls layout, no scroll listener
 *     inside an animation loop, no `will-change` left behind.
 *   · the ACTIVE section comes from one IntersectionObserver with a thin
 *     observation line at 45% of the viewport — the browser reports
 *     crossings off the main thread's layout path (no scroll handler, no
 *     per-frame getBoundingClientRect).
 *   · reduced-motion is irrelevant to the reads (they are position
 *     feedback, not choreography) — the CONSUMERS' sheets decide what
 *     transitions die under the belt.
 *
 * Consumers: the landing (window scroller), ScrollSpine on public pages
 * (window scroller) and inside the app shell (the `.content` scroller —
 * the shell scrolls a container, not the window).
 */
import { useCallback, useEffect, useState } from 'react';

/* ─────────────────────────── shared helpers ─────────────────────────── */

/**
 * Reduced-motion read at call time (non-reactive — the landing's
 * contract). Reactive consumers use `motion/useReducedMotion`.
 */
export const prefersReduced = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 0 → 1 progress of a scroller's geometry; degenerate scrollers read 0. */
export function scrollProgressValue(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
): number {
  const max = scrollHeight - clientHeight;
  return max > 0 ? Math.min(1, Math.max(0, scrollTop / max)) : 0;
}

/* ─────────────────────── progress (state) ─────────────────────── */

/**
 * The window's reading progress as React state, quantised to `steps`
 * (consumers that show a STEP re-render only when the step changes, not
 * on every scroll frame). rAF-throttled passive listener.
 *
 * Extracted from the landing's useScrollProgress (r369) unchanged.
 */
export function useScrollProgress(steps = 0): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const raw = scrollProgressValue(
        window.scrollY,
        document.documentElement.scrollHeight,
        window.innerHeight,
      );
      /* r369 phone-smoothness: quantised consumers subscribe to the
       * quantised value, so React re-renders only on step changes. */
      setP(steps > 0 ? Math.round(raw * steps) / steps : raw);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [steps]);
  return p;
}

/**
 * An ELEMENT scroller's reading progress as React state (the app shell's
 * `.content` is the one real scroller there — the window never moves).
 * Same contract as useScrollProgress: one passive rAF-throttled
 * listener, quantised when `steps > 0`. A null/unscrolled element reads 0.
 */
export function useElementScrollProgress(
  target: HTMLElement | null,
  steps = 0,
): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!target) return undefined;
    let raf = 0;
    const read = () => {
      raf = 0;
      const raw = scrollProgressValue(target.scrollTop, target.scrollHeight, target.clientHeight);
      setP(steps > 0 ? Math.round(raw * steps) / steps : raw);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    target.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [target, steps]);
  return p;
}

/* ─────────────────────── rail fill (DOM-direct) ─────────────────────── */

/**
 * The rail writer: transforms a fill element straight from the DOM via
 * ONE passive rAF listener — a scroll frame costs no React render at
 * all (the landing's ScrollRail contract). Works for the window (target
 * null) or an element scroller (the shell's `.content`).
 *
 * Returns an ATTACH callback for the fill element (not a ref object):
 * the rail may mount LATE (the spine gates it on the collected section
 * list), and a plain ref's `.current` flip never re-runs this effect —
 * the callback-ref state does.
 *
 * The consumer owns the transform-origin (CSS decides RTL direction);
 * this hook only writes `scaleX(p)`.
 */
export function useRailFill(target: HTMLElement | null): (node: HTMLElement | null) => void {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const attach = useCallback((el: HTMLElement | null) => setNode(el), []);
  useEffect(() => {
    if (!node) return undefined;
    let raf = 0;
    /* r387 P6 (rail Composite): an UNQUANTISED scaleX write every rAF
       scroll frame is a style mutation per frame, and each mutation
       re-runs the compositor's layerization pass (CDP --trace on
       /student/messages: Layerize ~116 ms/s; spine off -> ~1-6).
       Quantise to 64 steps (~6px of line at 390) and skip the write
       when the step is unchanged: the line still lands exact at rest,
       but most scroll frames write nothing. */
    let last = -1;
    const read = () => {
      raf = 0;
      const p = target
        ? scrollProgressValue(target.scrollTop, target.scrollHeight, target.clientHeight)
        : scrollProgressValue(
            window.scrollY,
            document.documentElement.scrollHeight,
            window.innerHeight,
          );
      const q = Math.round(p * 64) / 64;
      if (q === last) return;
      last = q;
      node.style.transform = `scaleX(${q})`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    if (target) {
      target.addEventListener('scroll', onScroll, { passive: true });
    } else {
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (target) target.removeEventListener('scroll', onScroll);
      else window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [node, target]);
  return attach;
}

/* ─────────────────────── active section (IO) ─────────────────────── */

/**
 * Which section is on screen: the last one whose top has crossed the
 * middle of the viewport. ONE IntersectionObserver for the whole surface
 * — N links never each own a scroll handler. No IntersectionObserver
 * (jsdom, very old engines): active stays 0 and consumers may render
 * without the highlight rather than guess.
 *
 * `select` runs once per effect run; return the observed nodes in
 * DOCUMENT ORDER (the landing's [data-stage] contract). Pass a
 * STABLE closure keyed on the node set (useMemo over the list) — the
 * effect re-arms when the closure identity changes, so a spine that
 * re-collects its sections after a lazy chunk lands swaps observers
 * exactly once per change.
 */
export function useActiveSection(select: () => HTMLElement[]): number {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const nodes = select();
    if (!nodes.length) return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;
    /* r369 phone-smoothness: a thin observation line sits at 45% of the
     * viewport; the band that crosses it is the active one. */
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) setActive(Math.max(0, nodes.indexOf(en.target as HTMLElement)));
        });
      },
      { rootMargin: '-45% 0px -54.9% 0px', threshold: 0 },
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [select]);
  return active;
}

/**
 * A scroller's geometry for “is this surface long enough to need a
 * spine?” — measured on mount and size changes, never per scroll frame. A null target measures the WINDOW (the public pages' own
 * scroller). Returns null before the first measure (jsdom without
 * layout: the consumer hides the gated UI, never guesses).
 */
export function useScrollGeometry(
  target: HTMLElement | null,
  { selector, routeKey }: { selector?: string; routeKey?: string } = {},
): {
  scrollHeight: number;
  clientHeight: number;
} | null {
  const [geo, setGeo] = useState<{ scrollHeight: number; clientHeight: number } | null>(null);
  useEffect(() => {
    const read = () => {
      const scrollHeight = target?.scrollHeight ?? document.documentElement.scrollHeight;
      const clientHeight = target?.clientHeight ?? window.innerHeight;
      setGeo(previous => previous?.scrollHeight === scrollHeight && previous.clientHeight === clientHeight
        ? previous : { scrollHeight, clientHeight });
    };
    read();
    const ro = target && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(read)
      : null;
    if (ro && target) {
      ro.observe(target);
      // A fixed viewport won't resize when the content inside grows.
      // Reattach to the shell's keyed content wrapper on route changes.
      const body = selector ? target.querySelector(selector) : null;
      if (body) ro.observe(body);
    }
    window.addEventListener('resize', read, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', read);
    };
  }, [target, selector, routeKey]);
  return geo;
}
