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
import { useCallback, useRef } from 'react';
import { reducedMotion, revealOnce } from '../../lib/life/life';

export function useLifeReveal<T extends HTMLElement>(): (el: T | null) => void {
  const disposeRef = useRef<(() => void) | null>(null);
  const ref = useCallback((el: T | null) => {
    disposeRef.current?.();
    disposeRef.current = null;
    if (el) {
      /* LIFE v1 (review r1): arm BEFORE the first paint — callback refs
       * run in the commit phase, so an in-view group is already hidden
       * at first paint and the cascade never flashes. `life-arm` hides
       * the group until the observer's first tick swaps it for
       * `life-in`. Reduced motion skips the arm entirely (static sheet;
       * revealOnce fires immediately). */
      if (!reducedMotion()) el.classList.add('life-arm');
      disposeRef.current = revealOnce([el], () => {
        el.classList.add('life-in');
        el.classList.remove('life-arm');
      });
    }
  }, []);
  /* The observer's lifetime belongs to the ELEMENT, not to this component's
   * effect pass: React calls the callback ref with `null` on unmount, which
   * disposes it (see the top of `ref`). An extra effect cleanup used to
   * dispose it too — and under StrictMode's dev double-invoke
   * (setup → cleanup → setup) that cleanup ran AFTER the ref had attached,
   * while the second setup did nothing, so the observer was gone and every
   * revealed group stayed `.life-arm` (`visibility: hidden`) FOREVER. That
   * is the state every browser belt runs against (StrictMode is on in
   * main.tsx), so the learning surfaces read blank below the hero. */
  return ref;
}
