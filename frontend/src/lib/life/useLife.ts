/** useLife.ts — React bindings for life.ts (identical in every lane; lane 1 owns evolution). */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { ambientLoop, countTo, pointerLife, reducedMotion, revealOnce, staggerIn, type SpringName } from './life';

export function useReducedMotion(): boolean {
  const [rm, setRm] = useState(() => reducedMotion());
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setRm(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return rm;
}

/** Children of the ref'd container (or [data-life-item] descendants) rise in once, staggered, when seen. */
export function useStaggerIn<T extends HTMLElement>(spring: SpringName = 'gentle'): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-life-item]'));
    const targets = items.length ? items : Array.from(root.children);
    targets.forEach((t) => ((t as HTMLElement).style.opacity = '0'));
    return revealOnce([root], () => void staggerIn(targets, spring));
  }, [spring]);
  return ref;
}

export function useCountUp<T extends HTMLElement>(to: number, format: (n: number) => string, from = 0): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stop = () => undefined as void;
    const dispose = revealOnce([el], () => {
      stop = countTo(el, to, format, { from }) as () => void;
    });
    return () => {
      dispose();
      stop();
    };
  }, [to, from, format]);
  return ref;
}

export function useAmbient<T extends HTMLElement>(frame: (t: number) => void): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => (ref.current ? ambientLoop(ref.current, frame) : undefined), [frame]);
  return ref;
}

export function usePointerLife<T extends HTMLElement>(kind: 'tilt' | 'magnet'): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => (ref.current ? pointerLife(ref.current, kind) : undefined), [kind]);
  return ref;
}
