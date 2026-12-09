/**
 * worldTransitions.ts — WORLD LANE 1 · P2-S8
 *
 * The contract motion language for route changes, rendered with the
 * View Transitions API where supported and a CSS-class fallback
 * everywhere else. One choreography:
 *   old view fades out fast (--w-dur-fast, ease-in-out)
 *   new view rises 8px + fades in (--w-dur-base, ease-out)
 * Reduced motion: both collapse to instant (the token ladder already
 * zeroes --w-dur-*; the class fallback additionally checks the media
 * query so the fallback never animates for RM users).
 *
 * Reduced-motion twin, native touch scrolling, and the 60fps rule are
 * respected by construction: only transform/opacity participate.
 */
import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export const ENTER_CLASS = 'w-route-enter';
export const EXIT_CLASS = 'w-route-exit';

/** True when the runtime supports same-document view transitions. */
export function supportsViewTransitions(): boolean {
  return typeof document !== 'undefined' && 'startViewTransition' in document;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Route transition orchestrator. Mount ONCE inside the Router (next to
 * ScrollResetOnPush). On every location change:
 *  - View Transitions path: document.startViewTransition lets the UA
 *    cross-fade the old/new snapshots; we only tag the root with the
 *    contract animation names via ::view-transition pseudos (styled in
 *    motion seat below).
 *  - Fallback path: the main element gets ENTER_CLASS re-triggered
 *    (remove → reflow → add) so the keyframe plays on the new page.
 */
export function WorldRouteTransitions() {
  const location = useLocation();
  const action = useNavigationType();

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

    if (supportsViewTransitions()) {
      // The UA snapshots around the DOM update; our CSS (world/theme.css
      // ::view-transition seats) drives the choreography. Nothing to do
      // in JS beyond marking the class the CSS targets.
      document.documentElement.dataset.wRoute = 'vt';
      return;
    }

    // Fallback: replay the enter animation on the new page's container.
    main.classList.remove(ENTER_CLASS);
    void (main as HTMLElement).offsetWidth; // reflow to restart the animation
    main.classList.add(ENTER_CLASS);
    const timer = window.setTimeout(() => main.classList.remove(ENTER_CLASS), 700);
    return () => window.clearTimeout(timer);
  }, [location, action]);
  return null;
}
