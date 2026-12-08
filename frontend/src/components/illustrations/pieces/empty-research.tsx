/**
 * mk-ill piece: empty-research — «لا نتائج بحث»
 *
 * world/2 flat-shape scene: a document with a question arc — the inquiry is open, the answer not yet.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, SKY, PAPER, SHAPE_INK, LILAC, Dots } from './worldIll';

export default function EmptyResearch() {
  return (
    <IllSvg>
      {/* the document */}
      <rect x="58" y="40" width="84" height="110" rx="12" fill={PAPER} stroke={SHAPE_INK} strokeWidth="2.5" />
      <rect x="72" y="58" width="40" height="8" rx="4" fill={SKY} opacity="0.6" />
      <rect x="72" y="76" width="56" height="8" rx="4" fill={SKY} opacity="0.6" />
      <rect x="72" y="94" width="44" height="8" rx="4" fill={SKY} opacity="0.6" />
      {/* the open question arc */}
      <path d="M78 132a22 22 0 1 1 44 0" fill="none" stroke={LILAC} strokeWidth="8" strokeLinecap="round" pathLength={100} data-life="draw" />
      <circle cx="100" cy="140" r="5" fill={SHAPE_INK} data-life="blink" />
      <Dots x={152} y={52} />
    </IllSvg>
  );
}
