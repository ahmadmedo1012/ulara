/**
 * worldIll — the mk-ill kit's WORLD palette bindings + shared shell.
 *
 * world/2 rebuild: the 16 state pieces moved from the r313 engraved
 * two-tone grammar to the WORLD CONTRACT flat-shape system — bold
 * flat shapes in the decorative `--w-shape-*` palette with ink
 * details on the world paper. The kit's export names, lazy registry
 * and 200×200 readability range are unchanged, so lane 3's consumers
 * keep compiling untouched.
 *
 * The palette bindings are var() strings: every piece re-themes with
 * [data-theme="dark"] through the shared world-contract tokens (the
 * contract sheet is imported by illustrations.css, which rides every
 * kit chunk).
 */
import type { ReactElement, ReactNode } from 'react';

/* the kit's world palette bindings — the ONLY colours pieces use */
export const INK = 'var(--w-ink)';
export const INK_SOFT = 'var(--w-ink-2)';
export const PAPER = 'var(--w-paper)';
export const PEACH = 'var(--w-shape-peach)';
export const MINT = 'var(--w-shape-mint)';
export const LILAC = 'var(--w-shape-lilac)';
export const SKY = 'var(--w-shape-sky)';
export const SUN = 'var(--w-shape-sun)';
export const SHAPE_INK = 'var(--w-shape-ink)';
export const AMBER = 'var(--w-amber)';
export const DANGER = 'var(--w-danger)';

/* the shared decorative shell — same contract as the old shell */
export function IllSvg({
  children,
  viewBox = '0 0 200 200',
}: {
  children: ReactNode;
  viewBox?: string;
}): ReactElement {
  return (
    // allow-emoji: bespoke illustration scene (mk-ill state-graphics kit) — not UI iconography
    <svg viewBox={viewBox} width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** the dotted texture — a grid of ink dots at low opacity. */
export function Dots({ x, y, cols = 4, rows = 3, gap = 10, opacity = 0.35 }: { x: number; y: number; cols?: number; rows?: number; gap?: number; opacity?: number }) {
  return (
    <g opacity={opacity} fill={INK}>
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((_, c) => (
          <circle key={`${r}-${c}`} cx={x + c * gap} cy={y + r * gap} r={1.6} />
        )),
      )}
    </g>
  );
}
