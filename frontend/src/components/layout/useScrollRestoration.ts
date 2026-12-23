import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType, type NavigationType } from 'react-router-dom';

const SCROLL_STORAGE_KEY_PREFIX = 'ulara.scroll:';

/* r152a (A4 P3): hardened browsers and embedded webviews can throw on
 * sessionStorage access itself (the app already guards this in
 * auth.store / LandingPage / ProfilePage) — an unguarded throw inside
 * this effect would land the whole app on the error boundary on every
 * navigation. Persistence and restore silently degrade instead. */
const readStoredScroll = (key: string): number | null => {
  try {
    const stored = sessionStorage.getItem(SCROLL_STORAGE_KEY_PREFIX + key);
    if (!stored) return null;
    const parsed = Number(stored);
    /* r415: a corrupted row ("NaN", "8e3x", truncation) parses to NaN —
     * `?? 0` never catches it, and every comparison against NaN is
     * false, so the watcher below could never honour (or stand down
     * from) a NaN restore target. Non-finite rows read as "no stored
     * position" and fall back to the top, exactly like a missing row. */
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const persistScroll = (key: string, scrollTop: number): void => {
  try {
    sessionStorage.setItem(SCROLL_STORAGE_KEY_PREFIX + key, String(scrollTop));
  } catch {
    /* storage blocked — skip persisting */
  }
};

/* r305-A4 (task 2-e): the POP restore's one-rAF apply can land while
 * the destination's height hasn't arrived yet — the shell's inner
 * Suspense fallback on a cold chunk, or a page whose data (lists /
 * charts / media) lands after mount. A real scroller CLAMPS the
 * programmatic write to scrollHeight − clientHeight, so the stored
 * offset silently degrades to whatever the short state can hold and
 * the position is lost the moment the real content replaces it
 * (measured in useScrollRestoration.test.tsx: POP into a route that
 * grows 100→2000px after the restore frame parks the user at the top,
 * forever). The watcher re-applies the stored offset for a bounded
 * window (wall-clock — see r363 below) and stands down the moment the offset is
 * honored, a new navigation replaces this effect, or the user scrolls
 * the container themselves (any position that isn't the one our own
 * write produced — the clamped result of our write always compares
 * equal to `expected`, user movement never does). PUSH/REPLACE —
 * always top, no stored offset to lose — are untouched.
 *
 * r363 — the budget is WALL-CLOCK, not frame-count. The original
 * window was "~60 rAF frames", which reads as ~1s at 60fps — but on a
 * janking main thread (the CI e2e runners, low-end phones recovering
 * from a background kill) 60 frames can stretch past any observer's
 * patience, and the watcher stood down BEFORE the late height ever
 * arrived: the restore was stranded at the clamped top and the test's
 * own 40s window never saw the position return (measured twice in CI:
 * 022f5db and ef92b4f, both attempts, while the same code passes 4/4
 * locally — the frames were starved, not the restore lost). A
 * wall-clock budget degrades honestly: under a healthy clock it
 * re-applies for the same practical span and still stands down the
 * moment the offset is honored; under starvation it keeps trying
 * through the whole window instead of dying early. */
// (r377) RESTORE_WATCH_MS removed: deterministic watcher, no cutoff.

/**
 * useScrollRestoration — saves the content scroll position per history
 * entry, restores it on POP (browser back/forward), scrolls to top on
 * PUSH/REPLACE except for an opted-in same-page search replacement.
 *
 * Pass the ref of the scroll container (the element that actually
 * scrolls — typically `.content` inside the AppShell, NOT window).
 *
 * See FR-008 (narrowed): scroll-position restoration only.
 */
export function useScrollRestoration(scrollRef: React.RefObject<HTMLElement | null>): void {
  const location = useLocation();
  const navigationType: NavigationType = useNavigationType();
  const previousKey = useRef<string | null>(null);
  const previousPath = useRef(location.pathname);
  const previousSearch = useRef(location.search);
  const { pathname, search } = location;
  const preserveScrollOnReplace = location.state?.preserveScrollOnReplace === true;
  const previousScrollTop = useRef<number>(0);

  const committedKey = useRef(location.key);
  useLayoutEffect(() => {
    committedKey.current = location.key;
  }, [location.key]);

  // The incoming route can emit a scroll before the passive effect has
  // persisted the departing entry. Do not let that event replace the
  // departing position; content shrink within one entry is not navigation.
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;

    const onScroll = () => {
      if (committedKey.current !== previousKey.current) return;
      previousScrollTop.current = node.scrollTop;
    };

    node.addEventListener('scroll', onScroll, { passive: true });
    return () => node.removeEventListener('scroll', onScroll);
  }, [scrollRef]);

  // Persist on navigate-away; restore or top-scroll on navigate-in.
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;

    // Save the OUTGOING key's scroll position from the last scroll
    // event, NOT live node.scrollTop: React commits the new route DOM
    // before this effect runs, and the browser clamps scrollTop to the
    // shorter page's max instantly — reading live persists the clamped
    // value (measured 257 at r305-shell-ds:285, failing ≥540 on every
    // CI attempt). The scroll-event value (previousScrollTop) is the
    // position the user actually reached (600), set before the click.
    if (previousKey.current && previousKey.current !== location.key) {
      persistScroll(previousKey.current, previousScrollTop.current);
    }

    const keepOffset = navigationType === 'REPLACE' && preserveScrollOnReplace
      && previousKey.current !== null && previousKey.current !== location.key
      && previousPath.current === pathname && previousSearch.current !== search;

    // The same watcher can recover a clamp from short pending results
    // on an opted-in replacement. A new navigation still cancels it.
    let applyRaf = 0;
    let watchRaf = 0;
    let honored = false;
    // What our last programmatic write produced (the clamped result).
    // -1 until the first apply: scroll events before the restore has
    // applied must not cancel it (old-code parity — the apply always
    // happened, even over a scroll that raced it).
    let expected = -1;
    // (r377) watchT0 removed with the wall-clock budget.

    const stopWatching = () => {
      if (applyRaf) {
        cancelAnimationFrame(applyRaf);
        applyRaf = 0;
      }
      if (watchRaf) {
        cancelAnimationFrame(watchRaf);
        watchRaf = 0;
      }
      node.removeEventListener('scroll', onWatchScroll);
    };

    const onWatchScroll = () => {
      if (expected < 0) return;
      if (honored) return;
      if (node.scrollTop !== expected) stopWatching(); // user intent wins
    };

    // r415 — the scrollHeight the last apply() saw; the watcher's gate.
    let lastApplyHeight = -1;

    const apply = () => {
      node.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
      lastApplyHeight = node.scrollHeight;
      expected = node.scrollTop;
      if (expected >= top - 1) {
        honored = true;
        stopWatching();
      }
    };

    const tick = () => {
      watchRaf = 0;
      if (honored) return;
      // r377 — deterministic: no wall-clock cutoff. The r363 4000ms budget
      // still stranded restores when height arrived after 4s under CI load.
      // Keep watching until honored, user intent, or unmount/navigation
      // (stopWatching on teardown). Height arrival is now inevitable, not timed.
      //
      // r415 — but the WATCH is not the WRITE. The r377 loop called apply()
      // every frame — a programmatic scrollTo (style write + scroll read)
      // 60×/s for as long as the offset stayed un-honored (a permanently
      // short destination burns that loop forever). A frame whose scrollHeight
      // equals the height at the last apply is a no-op: the write is gated on
      // the height actually arriving, so the idle loop costs one cached layout
      // read per frame and never re-writes the same clamped position. The
      // determinism contract is untouched — the first height change still
      // re-applies within one frame of arriving.
      const heightAtLastApply = lastApplyHeight;
      watchRaf = requestAnimationFrame(() => {
        watchRaf = 0;
        if (honored) return;
        if (node.scrollHeight !== heightAtLastApply) apply();
        tick();
      });
    };

    let restoreTeardown: (() => void) | null = null;
    // Effect-scoped so `apply` (defined above) closes over the restore
    // target — a block-scoped const inside the POP branch would leak
    // the reference to the global `window.top` (measured: NaN writes).
    let top = 0;

    if (navigationType === 'POP' || keepOffset) {
      top = keepOffset ? previousScrollTop.current : readStoredScroll(location.key) ?? 0;
      node.addEventListener('scroll', onWatchScroll, { passive: true });
      // Run after layout so the content is in place; the bounded
      // watcher completes the restore if the height arrives late.
      applyRaf = requestAnimationFrame(() => {
        applyRaf = 0;
        apply();
        if (!honored) tick();
      });
      restoreTeardown = stopWatching;
    } else {
      // PUSH/REPLACE: top of the new route.
      node.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }

    previousKey.current = location.key;
    previousPath.current = pathname;
    previousSearch.current = search;
    previousScrollTop.current = keepOffset ? top : 0;
    return () => restoreTeardown?.();
  }, [location.key, pathname, search, preserveScrollOnReplace, navigationType, scrollRef]);
}
