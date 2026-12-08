/**
 * useLifeReveal — LIFE v1 lane-3 hook (docs/life/lane3).
 *
 * Marks a container with `life-in` ONCE when it is seen (lib/life
 * revealOnce: never waits for scroll to stop, never re-hides a seen
 * group, in-view groups run at mount). The CSS side (styles/student.css
 * → the LIFE v1 layer) decides what moving inside a `.life-in` group
 * means per surface. Reduced motion: revealOnce fires immediately and
 * the contract tokens collapse every animation to 1ms — a static sheet.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { revealOnce } from '../../lib/life/life';

export function useLifeReveal<T extends HTMLElement>(): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return revealOnce([el], () => el.classList.add('life-in'));
  }, []);
  return ref;
}
