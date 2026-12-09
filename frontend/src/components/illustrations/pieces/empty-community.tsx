/**
 * mk-ill piece: empty-community — «لا أعضاء بعد»
 *
 * world/2 flat-shape scene: three figure-discs at different distances — the circle is drawn, the seats open.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, MINT, PEACH, SKY, SHAPE_INK, Dots } from './worldIll';

export default function EmptyCommunity() {
  return (
    <IllSvg>
      {/* the community arc — the circle itself */}
      <path d="M44 140a56 56 0 0 1 112 0" fill="none" stroke={MINT} strokeWidth="10" strokeLinecap="round" pathLength={100} data-life="draw" />
      {/* the seated figures */}
      <circle cx="72" cy="112" r="14" fill={PEACH} />
      <circle cx="100" cy="98" r="17" fill={SKY} />
      <circle cx="128" cy="112" r="14" fill={PEACH} />
      {/* the open seat */}
      <circle cx="128" cy="112" r="6" fill="none" stroke={SHAPE_INK} strokeWidth="2.5" strokeDasharray="2 4" data-life="dash" />
      <Dots x={52} y={52} />
    </IllSvg>
  );
}
