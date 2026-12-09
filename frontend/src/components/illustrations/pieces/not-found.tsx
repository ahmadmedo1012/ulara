/**
 * mk-ill piece: not-found — «غير موجود»
 *
 * world/2 flat-shape scene: the folded path that ends in open dots — the way is drawn, the destination is not.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, MINT, LILAC, SHAPE_INK, PEACH } from './worldIll';

export default function NotFound() {
  return (
    <IllSvg>
      {/* the folded path */}
      <path d="M40 130c30 0 30-44 60-44s30 44 60 44" fill="none" stroke={MINT} strokeWidth="12" strokeLinecap="round" pathLength={100} data-life="draw" />
      {/* the path folds over the lilac sheet */}
      <rect x="74" y="70" width="52" height="66" rx="10" fill={LILAC} opacity="0.35" />
      {/* the end that never arrives — open dots */}
      <circle cx="160" cy="130" r="7" fill="none" stroke={SHAPE_INK} strokeWidth="3" strokeDasharray="2 4" data-life="blink" />
      <circle cx="34" cy="130" r="7" fill={SHAPE_INK} />
      {/* the dropped pin */}
      <g data-life="sway">
        <path d="M100 56a12 12 0 0 1 12 12c0 8-12 18-12 18s-12-10-12-18a12 12 0 0 1 12-12Z" fill={PEACH} stroke={SHAPE_INK} strokeWidth="2.5" />
        <circle cx="100" cy="68" r="4" fill={SHAPE_INK} />
      </g>
    </IllSvg>
  );
}
