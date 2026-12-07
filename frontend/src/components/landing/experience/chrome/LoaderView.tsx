/**
 * LoaderView — the experience's loading plate (Phase 3, §5.2).
 *
 * Visible only while the first scene prepares, never a gate: it fades after
 * `minVisibleMs` (or immediately under reduced motion / the intro-skip flag)
 * and is pointer-transparent, so it can never swallow a click.
 */
import { useEffect, useRef, useState } from 'react';
import { PerlinBorder } from './PerlinBorder';

export interface LoaderViewProps {
  /** ms the plate stays visible once mounted; reduced motion and skip force 0 */
  minVisibleMs?: number;
  /** hold the plate fully opaque while the tier settles beneath (the T2 → T0
   * re-seat must never print after the reveal — measured: the flip landed
   * ~105 ms after the reveal and shifted the whole column, CLS +0.46 at
   * 390). The leave timer starts when the hold lifts; minVisibleMs is
   * measured from mount, so a hold never re-adds the wait. */
  hold?: boolean;
  onDone?: () => void;
}

export function loaderViewShouldShow(skip: boolean, reducedMotion: boolean): boolean {
  return !skip && !reducedMotion;
}

export function LoaderView({ minVisibleMs = 900, hold = false, onDone }: LoaderViewProps) {
  const [leaving, setLeaving] = useState(false);
  const mountedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      onDone?.();
      return undefined;
    }
    if (mountedAtRef.current === null) mountedAtRef.current = performance.now();
    /* held: the plate stays up (opaque) until the hold lifts */
    if (hold) return undefined;
    const reduced = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let skip = false;
    try {
      skip = sessionStorage.getItem('ulara-intro-skip') === '1';
    } catch { /* ignore */ }
    const waited = performance.now() - mountedAtRef.current;
    const wait = Math.max(0, (loaderViewShouldShow(skip, reduced) ? minVisibleMs : 0) - waited);
    const id = window.setTimeout(() => {
      setLeaving(true);
      const done = window.setTimeout(() => onDone?.(), 320);
      window.setTimeout(() => window.clearTimeout(done), 400);
    }, wait);
    return () => window.clearTimeout(id);
  }, [minVisibleMs, onDone, hold]);

  return (
    <div className={`exp-loader${leaving ? ' is-leaving' : ''}`} role="status" aria-live="polite" aria-label="جارٍ تهيئة أُلارا">
      <div className="exp-loader-plate">
        <PerlinBorder seed={7} />
        <span className="exp-loader-word">جارٍ تهيئة أُلارا</span>
        <span className="exp-loader-bar" aria-hidden="true"><i /></span>
      </div>
    </div>
  );
}
