/**
 * mk-ill piece: empty-notifications — «لا إشعارات»
 *
 * world/2 flat-shape scene: a quiet speech bubble — silence is the state, the halo says the system rests.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, LILAC, PAPER, SHAPE_INK, MINT, Dots } from './worldIll';

export default function EmptyNotifications() {
  return (
    <IllSvg>
      {/* the resting halo */}
      <circle cx="100" cy="92" r="56" fill={LILAC} opacity="0.45" data-life="breathe" />
      {/* the bubble */}
      <path d="M56 60a16 16 0 0 1 16-16h56a16 16 0 0 1 16 16v44a16 16 0 0 1-16 16H96l-24 22v-22h-4a12 12 0 0 1-12-12Z" fill={PAPER} stroke={SHAPE_INK} strokeWidth="2.5" />
      {/* the three resting dots */}
      <circle cx="82" cy="82" r="5" fill={MINT} />
      <circle cx="100" cy="82" r="5" fill={SHAPE_INK} opacity="0.4" data-life="blink" />
      <circle cx="118" cy="82" r="5" fill={MINT} />
      <g data-life="drift"><Dots x={38} y={140} /></g>
    </IllSvg>
  );
}
