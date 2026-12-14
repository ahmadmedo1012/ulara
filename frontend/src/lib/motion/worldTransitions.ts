/**
 * worldTransitions.ts — WORLD LANE 1 · P2-S8 (r427-cured)
 *
 * The contract motion language for route changes: the enter keyframe
 * replays on every new page (w-route-enter), the component-level View
 * Transitions (CourseVt/LectureVt) own their shared-element pairings
 * where the UA supports them, and everything collapses to instant for
 * reduced motion. Only transform/opacity participate.
 *
 * r427 cure: the L4 history patching (startViewTransition around
 * push/replace/popstate) is retired — it dropped route renders for
 * lazy chunks and crashed the tab on back. The full evidence lives in
 * the cure note inside the file body.
 */
import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const ENTER_CLASS = 'w-route-enter';

let vtPatched = false;

/**
 * r427 cure — the L4 history VT wrap is retired in full.
 * L4 (6c21e140) wrapped history.pushState/replaceState AND started a
 * held-open transition on popstate. Measured unsound against
 * react-router v7's async commits and this Chromium build:
 *   · push/replace: the router's state update rides startTransition and
 *     the route component is a lazy chunk — the flushSync inside the VT
 *     callback flushed the history mutation only, and the route render
 *     never committed (URL moved, DOM stayed on the old page, the lazy
 *     chunk was never even fetched — reproduced on /student/courses,
 *     motion on; reduced-motion unaffected);
 *   · a component-level VT (CourseVt/LectureVt r403/r405) starting its
 *     own transition nested a SECOND one via the patched pushState —
 *     the UA skips the first, and repeated navigation could crash the
 *     tab (compositor snapshot leak);
 *   · POP: the held-open popstate transition crashes the tab outright
 *     (page crash on the first in-app back after a client-side push).
 * Push/replace/POP therefore all stay native: correctness first. The
 * route choreography falls back to the w-route-enter class replay
 * below (the pre-L4 behaviour), and the component-level VTs
 * (CourseVt/LectureVt — they wrap navigate themselves and the UA
 * skips gracefully over a cold lazy chunk) keep their shared-element
 * pairings. A sound push-side re-introduction is React Router v7's
 * own `viewTransition` prop on the shell's Links — a later wave. */
/*
 * r427: no history patching — the whole L4 patch retired. Kept as a
 * documented no-op so the mount site and the vtPatched guard stay
 * meaningful for the later sound re-introduction (see the cure note).
 */
function patchHistoryForViewTransitions(): (() => void) | undefined {
  if (vtPatched) return undefined;
  vtPatched = true;
  return () => {
    vtPatched = false;
  };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Route transition orchestrator. Mount ONCE inside the Router (next to
 * ScrollResetOnPush). On every location change the main element gets
 * ENTER_CLASS re-triggered (remove → reflow → add) so the contract
 * keyframe plays on the new page; the component-level VTs run beside
 * this (they never touch the router's history).
 */
export function WorldRouteTransitions() {
  const location = useLocation();
  const action = useNavigationType();

  useEffect(() => patchHistoryForViewTransitions(), []);

  useEffect(() => {
    // LIFE v1 (lane 1) — directional, RTL-aware route choreography.
    // PUSH = forward (the page travels toward the inline-start),
    // POP = back (inverse), REPLACE = pure cross-fade. The physical
    // sign flips via --w-route-sign under [dir='rtl'] (theme.css), so
    // the SAME tokens drive both directions — no magic numbers here.
    document.documentElement.dataset.wRouteDir =
      action === 'PUSH' ? 'forward' : action === 'POP' ? 'back' : 'replace';

    if (prefersReducedMotion()) return;
    const main = document.getElementById('main') ?? document.querySelector('main');
    if (!main) return;

    /* r427: the class replay IS the route choreography now — the L4
     * snapshot seats only paint for the component VTs (CourseVt/
     * LectureVt), which tag themselves; this orchestrator never starts
     * a transition, so replay the enter keyframe on every new page. */
    main.classList.remove(ENTER_CLASS);
    void (main as HTMLElement).offsetWidth; // reflow to restart the animation
    main.classList.add(ENTER_CLASS);
    const timer = window.setTimeout(() => main.classList.remove(ENTER_CLASS), 700);
    return () => window.clearTimeout(timer);
  }, [location, action]);
  return null;
}
