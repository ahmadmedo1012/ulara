/**
 * PerlinBorder — the hand-drawn plate border (Phase 3, §5).
 *
 * Four SVG paths at a 3px non-scaling stroke, re-jittered at 8fps by a
 * deterministic hash, only while the element is on screen and the reader has
 * not asked for reduced motion. The ink seat is the token (--ink-stroke), so
 * both themes stay on canon.
 */
import { useEffect, useRef, useState } from 'react';

const RATES = 125; // 8fps

function hash(seed: number, step: number): number {
  let h = (seed * 374761393 + step * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One jittered edge of the plate: each edge is its own plan `<path>`. */
function edgePath(seed: number, step: number, edge: 'top' | 'right' | 'bottom' | 'left', jitter: number): string {
  const point = (count: number, at: (t: number) => [number, number], salt: number) =>
    Array.from({ length: count }, (_, i) => {
      const t = count === 1 ? 0 : i / (count - 1);
      const [x, y] = at(t);
      const jx = (hash(seed + salt + i * 7, step) - 0.5) * jitter;
      const jy = (hash(seed + salt + i * 13 + 3, step) - 0.5) * jitter;
      return `${(x + jx).toFixed(2)} ${(y + jy).toFixed(2)}`;
    }).join(' L ');
  switch (edge) {
    case 'top':
      return `M ${point(7, (t) => [2 + t * 96, 2], 0)}`;
    case 'right':
      return `M ${point(5, (t) => [98, 2 + t * 96], 11)}`;
    case 'bottom':
      return `M ${point(7, (t) => [98 - t * 96, 98], 23)}`;
    default:
      return `M ${point(5, (t) => [2, 98 - t * 96], 37)}`;
  }
}

interface PerlinBorderProps {
  /** a stable identity for the jitter; two borders on one page must differ */
  seed?: number;
  /** px of hand wobble on the 100×100 viewBox */
  jitter?: number;
  className?: string;
}

export function PerlinBorder({ seed = 1, jitter = 1.6, className }: PerlinBorderProps) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [step, setStep] = useState(0);
  /* r415: `visible` stays true-first — the observer reports the truth
   * within a frame (at most 1-2 ticks before it does); the test env's
   * silent no-op IO depends on the true-first start, and flipping it
   * stranded the pinned 8fps contract. The real win below is the LIVE
   * reduced-motion listener. */
  const [visible, setVisible] = useState(true);
  /* r415: reduced motion is a LIVE state, not a mount-time sample —
   * the OS setting can flip mid-session and the ticks must stop the
   * moment it does (the old code sampled once at effect time, so a
   * session that starts allowed and flips to reduced kept re-jittering
   * until the footer scrolled out). */
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const node = ref.current;
    let io: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        setVisible(entries.some((entry) => entry.isIntersecting));
      });
      io.observe(node);
    }
    let mq: MediaQueryList | null = null;
    let onRm: (() => void) | null = null;
    if (typeof window.matchMedia === 'function') {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      onRm = () => setReduced(mq!.matches);
      setReduced(mq.matches);
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onRm);
      else mq.addListener(onRm); // Safari < 14
    }
    return () => {
      io?.disconnect();
      if (mq !== null && onRm !== null) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onRm);
        else mq.removeListener(onRm);
      }
    };
  }, []);

  useEffect(() => {
    if (!visible || reduced || typeof window === 'undefined') return undefined;
    const id = window.setInterval(() => setStep((s) => s + 1), RATES);
    return () => window.clearInterval(id);
  }, [visible, reduced]);

  return (
    <svg
      ref={ref}
      className={`exp-perlin${className ? ` ${className}` : ''}`}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {(['top', 'right', 'bottom', 'left'] as const).map((edge) => (
        <path
          key={edge}
          d={edgePath(seed, step, edge, jitter)}
          fill="none"
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
