/**
 * flip.ts — FLIP list life (lane 1 extension of the life engine).
 *
 * NOT part of the byte-locked LIFE CONTRACT (§4) — that trio evolves only
 * through lane 1 consensus; extensions like this live beside it under
 * lib/life/ so the contract files stay byte-identical across all lanes.
 *
 * useFlipList measures every child of the ref'd container on each commit
 * (layout effect, pre-paint) and plays the DELTA as a snappy spring:
 * rows that moved slide to their new place instead of teleporting, rows
 * that entered rise in. Exit animation is intentionally out of scope —
 * a removed row is gone before React commits; animate exits with the
 * overlay pattern (useDelayedUnmount) instead.
 *
 * Compositor-only: transform + opacity. Reduced motion: no-op.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { reducedMotion, springTo } from './life';

export function useFlipList<T extends HTMLElement>(): RefObject<T> {
  const ref = useRef<T>(null);
  const rects = useRef<Map<Element, DOMRect>>(new Map());

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || reducedMotion()) return;
    const items = Array.from(root.children);
    const prev = rects.current;
    const next = new Map<Element, DOMRect>();

    for (const el of items) {
      const now = el.getBoundingClientRect();
      next.set(el, now);
      const was = prev.get(el);

      if (!was) {
        // Entered: a small gentle rise, capped by the contract tokens.
        // (px resolved here: WAAPI keyframes should not rely on var()
        // resolution inside transform strings.)
        const risePx =
          parseFloat(
            getComputedStyle(document.documentElement)
              .getPropertyValue('--life-rise-sm')
          ) || 6;
        if (!reducedMotion()) {
          void springTo(
            el,
            [
              { opacity: 0, transform: `translate3d(0, ${risePx}px, 0)` },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            'gentle',
          );
        }
        continue;
      }

      const dx = was.left - now.left;
      const dy = was.top - now.top;
      if ((dx === 0 && dy === 0) || reducedMotion()) continue;

      // Invert, then play to identity. rAF keeps the inverted frame
      // off the paint; the spring owns the settle.
      (el as HTMLElement).style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      requestAnimationFrame(() => {
        void springTo(
          el,
          [
            { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          'snappy',
        );
      });
    }

    rects.current = next;
  });

  return ref;
}
