/**
 * shared.ts — shared-element continuity (lane 1 extension of the life
 * engine; NOT part of the byte-locked contract trio under §4).
 *
 * View Transitions API where supported; without it the update still
 * happens — it just doesn't animate (a graceful no-op, never a broken
 * page). Reduced motion skips the animation for the same reason.
 *
 * Lanes 2/3 adopt this for card → detail and list → detail:
 *   const ref = useSharedElement<HTMLDivElement>('offer-hero');
 *   ...<div ref={ref} />
 *   openOverlay(() => withSharedTransition(() => setOpen(true)));
 * The SAME `name` must be live on exactly one element at a time — that
 * is why `useSharedElement(name, active)` takes the active flag.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { reducedMotion } from './life';

/** True when the runtime supports same-document view transitions. */
export function supportsSharedTransitions(): boolean {
  return typeof document !== 'undefined' && 'startViewTransition' in document;
}

/**
 * Run a state update inside a view transition when the runtime supports
 * it (and motion is allowed); otherwise run it synchronously. The DOM
 * diff between old and new snapshots is what animates — tag both sides
 * with the same `view-transition-name` (via useSharedElement).
 */
export function withSharedTransition(update: () => void): void {
  if (typeof document === 'undefined' || reducedMotion() || !supportsSharedTransitions()) {
    update();
    return;
  }
  void document.startViewTransition(update);
}

/**
 * Tag the ref'd element with the shared-element `name` while `active`.
 * Inactive (or when the runtime lacks support) the name is cleared so
 * two live elements never carry the same name.
 */
export function useSharedElement<T extends HTMLElement>(
  name: string,
  active = true,
): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = active && supportsSharedTransitions() && !reducedMotion();
    el.style.setProperty('view-transition-name', on ? name : 'none');
    return () => el.style.setProperty('view-transition-name', 'none');
  }, [name, active]);
  return ref;
}
