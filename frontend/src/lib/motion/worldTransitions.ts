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
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';

const ENTER_CLASS = 'w-route-enter';

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => unknown;
};

let vtPatched = false;

/**
 * r424 L4 — FIRE the transition. The stylesheet choreography below
 * (theme.css ::view-transition pseudos) only paints if the UA is
 * asked to snapshot, and declarative <BrowserRouter> never asks.
 * So: wrap the router's own history mutations. push/replace run
 * inside startViewTransition with flushSync so React commits the
 * new route before the UA captures the "new" snapshot; POP (back/
 * forward) starts in capture phase and holds the callback open
 * until the router's commit lands. Unsupported/RM: untouched —
 * the class-replay fallback in the effect below still drives.
 */
function patchHistoryForViewTransitions(): (() => void) | undefined {
  if (vtPatched) return undefined;
  const doc = document as ViewTransitionDocument;
  if (typeof doc.startViewTransition !== 'function') return undefined;
  if (prefersReducedMotion()) return undefined;
  vtPatched = true;
  const history = window.history;
  const origPush = history.pushState.bind(history);
  const origReplace = history.replaceState.bind(history);

  const wrap = (
    orig: History['pushState'],
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ) => {
    const run = () => orig.call(history, data, unused, url ?? undefined);
    if (prefersReducedMotion() || typeof doc.startViewTransition !== 'function') {
      run();
      return;
    }
    try {
      const vt = doc.startViewTransition(() => {
        flushSync(run);
      }) as { ready?: Promise<unknown>; updateCallbackDone?: Promise<unknown>; finished?: Promise<unknown> } | undefined;
      /* a cold lazy chunk suspends past the UA's update window and
         the transition aborts — graceful by spec, but its `finished`
         rejection must never surface as a console error */
      /* catch every promise of the triple — an aborted cold-chunk
         transition rejects ready/updateCallbackDone too, and an
         unhandled rejection here would read as a page error */
      vt?.ready?.catch(() => undefined);
      vt?.updateCallbackDone?.catch(() => undefined);
      vt?.finished?.catch(() => undefined);
    } catch {
      run();
    }
  };
  history.pushState = (data: unknown, unused: string, url?: string | URL | null) =>
    wrap(origPush, data, unused, url);
  history.replaceState = (data: unknown, unused: string, url?: string | URL | null) =>
    wrap(origReplace, data, unused, url);

  const onPop = () => {
    if (prefersReducedMotion() || typeof doc.startViewTransition !== 'function') return;
    try {
      const before = document.title;
      const vt = doc.startViewTransition(async () => {
        /* hold the capture open until the router commits (title is
           the route-commit tell; capped well inside the UA window) */
        for (let i = 0; i < 6; i++) {
          await new Promise((r) => requestAnimationFrame(r));
          if (document.title !== before) break;
        }
      }) as { ready?: Promise<unknown>; updateCallbackDone?: Promise<unknown>; finished?: Promise<unknown> } | undefined;
      /* catch every promise of the triple — an aborted cold-chunk
         transition rejects ready/updateCallbackDone too, and an
         unhandled rejection here would read as a page error */
      vt?.ready?.catch(() => undefined);
      vt?.updateCallbackDone?.catch(() => undefined);
      vt?.finished?.catch(() => undefined);
    } catch {
      /* the router's own commit proceeds untouched */
    }
  };
  window.addEventListener('popstate', onPop, true);

  return () => {
    history.pushState = origPush;
    history.replaceState = origReplace;
    window.removeEventListener('popstate', onPop, true);
    vtPatched = false;
  };
}

/** True when the runtime supports same-document view transitions. */
function supportsViewTransitions(): boolean {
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
