import { useEffect, useRef, useState, type ComponentType } from 'react';
import { fragmentId } from '../../../hooks/usePublicFragmentHistory';
import { getLenis } from '../../../lib/motion/sheetLenis';

const INTENT = ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown', 'focusin', 'hashchange'] as const;

/** Kept after the first load, so coming back renders the whole page at once and
 *  the browser can restore the scroll position. */
let cached: ComponentType | null = null;

/**
 * Loads the sections under the hero once the hero has had time to paint, or at
 * once for a section link or the first sign the visitor is moving.
 */
export function useBelowHero(): ComponentType | null {
  const [Below, setBelow] = useState<ComponentType | null>(() => cached);
  const loaded = Below !== null;
  /** A section link was followed before its section existed. */
  const jumped = useRef(false);

  useEffect(() => {
    if (loaded) return undefined;
    let live = true;
    let pending = false;
    let frame = 0;
    let timer = 0;
    const load = () => {
      if (pending) return;
      pending = true;
      import('./TerminalBelowHero').then(
        (module) => { cached = module.default; if (live) setBelow(() => module.default); },
        () => { pending = false; }, // the next sign of intent tries again
      );
    };
    // A deep link counts as a followed link: a slow file can outlast the page's own retries.
    if (window.location.hash) { jumped.current = true; load(); }
    else frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => { timer = window.setTimeout(load, 200); });
    });
    const followed = () => { jumped.current = true; };
    window.addEventListener('hashchange', followed);
    INTENT.forEach((type) => window.addEventListener(type, load, { passive: true }));
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', followed);
      INTENT.forEach((type) => window.removeEventListener(type, load));
    };
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    // Smooth scrolling caches the page height; without this it stops at the old end.
    const engine = getLenis();
    engine?.resize();
    const target = jumped.current ? document.getElementById(fragmentId(window.location.hash)) : null;
    if (!target) return;
    // A native jump also moves where Tab goes next; this one has to do it by hand.
    const hadTabIndex = target.hasAttribute('tabindex');
    if (!hadTabIndex) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    target.blur();
    if (!hadTabIndex) target.removeAttribute('tabindex');
    if (engine) engine.scrollTo(target, { immediate: true });
    else target.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [loaded]);

  return Below;
}
