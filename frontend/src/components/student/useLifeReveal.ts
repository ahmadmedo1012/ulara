/**
 * useLifeReveal — LIFE v1 lane-3 hook (docs/life/lane3).
 *
 * Marks a container with `life-in` ONCE when it is seen (lib/life
 * revealOnce: never waits for scroll to stop, never re-hides a seen
 * group, in-view groups run at mount). The CSS side (styles/student.css
 * → the LIFE v1 layer) decides what moving inside a `.life-in` group
 * means per surface. Reduced motion: revealOnce fires immediately and
 * the contract tokens collapse every animation to 1ms — a static sheet.
 *
 * Callback ref (not a RefObject): the containers this hook arms often
 * mount conditionally AFTER the owning component's first effect run
 * (pending → resolved handoffs), so the reveal must ride the element's
 * own attach — a plain `useRef` effect would run once against `null`
 * and the group would silently never reveal.
 */
import { useCallback, useEffect, useRef } from 'react';
import { revealOnce } from '../../lib/life/life';

export function useLifeReveal<T extends HTMLElement>(): (el: T | null) => void {
  const disposeRef = useRef<(() => void) | null>(null);
  const ref = useCallback((el: T | null) => {
    disposeRef.current?.();
    disposeRef.current = null;
    if (el) {
      disposeRef.current = revealOnce([el], () => el.classList.add('life-in'));
    }
  }, []);
  useEffect(() => () => disposeRef.current?.(), []);
  return ref;
}
