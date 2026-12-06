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

/** A jittered inset rectangle: top, right, bottom, left, each 2–4 points. */
function jitterPath(seed: number, step: number, jitter: number): string {
  const points = (count: number, at: (t: number) => [number, number]) =>
    Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      const [x, y] = at(t);
      const jx = (hash(seed + i * 7, step) - 0.5) * jitter;
      const jy = (hash(seed + i * 13 + 3, step) - 0.5) * jitter;
      return `${(x + jx).toFixed(2)} ${(y + jy).toFixed(2)}`;
    }).join(' L ');

  const top = points(7, (t) => [2 + t * 96, 2]);
  const right = points(5, (t) => [98, 2 + t * 96]);
  const bottom = points(7, (t) => [98 - t * 96, 98]);
  const left = points(5, (t) => [2, 98 - t * 96]);
  return `M ${top} L ${right.slice(2)} L ${bottom.slice(2)} L ${left.slice(2)} Z`;
}

export interface PerlinBorderProps {
  /** a stable identity for the jitter; two borders on one page must differ */
  seed?: number;
  /** px of hand wobble on the 100×100 viewBox */
  jitter?: number;
  className?: string;
}

export function PerlinBorder({ seed = 1, jitter = 1.6, className }: PerlinBorderProps) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const node = ref.current;
    let io: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        setVisible(entries.some((entry) => entry.isIntersecting));
      });
      io.observe(node);
    }
    return () => io?.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || typeof window === 'undefined') return undefined;
    const reduced = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;
    const id = window.setInterval(() => setStep((s) => s + 1), RATES);
    return () => window.clearInterval(id);
  }, [visible]);

  return (
    <svg
      ref={ref}
      className={`exp-perlin${className ? ` ${className}` : ''}`}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={jitterPath(seed, step, jitter)} fill="none" strokeWidth={3} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
