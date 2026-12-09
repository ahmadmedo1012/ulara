/**
 * mk-ill piece: exam-complete — «اكتمل الاختبار»
 *
 * world/2 flat-shape scene: the certificate with its seal and ribbon tails — finished, graded, settled.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, PAPER, SUN, SHAPE_INK, MINT, PEACH } from './worldIll';

export default function ExamComplete() {
  return (
    <IllSvg>
      {/* the certificate */}
      <rect x="46" y="52" width="108" height="82" rx="12" fill={PAPER} stroke={SHAPE_INK} strokeWidth="2.5" />
      <rect x="62" y="70" width="52" height="8" rx="4" fill={MINT} />
      <rect x="62" y="88" width="72" height="8" rx="4" fill={MINT} opacity="0.7" />
      {/* the ribbon tails */}
      <path d="M92 134l-6 24 12-8 10 8-4-24Z" fill={PEACH} data-life="sway" />
      {/* the seal */}
      <circle cx="126" cy="122" r="16" fill={SUN} stroke={SHAPE_INK} strokeWidth="2.5" data-life="breathe" />
      <path d="M120 122l4 4 8-9" fill="none" stroke={SHAPE_INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" pathLength={100} data-life="draw" />
    </IllSvg>
  );
}
