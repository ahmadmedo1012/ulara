/**
 * mk-ill piece: empty-library — «الرفّ فارغ»
 *
 * world/2 flat-shape scene: a leaning book pair on a shelf line — the shelf waits for its collection.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, PEACH, MINT, PAPER, SHAPE_INK, SUN } from './worldIll';

export default function EmptyLibrary() {
  return (
    <IllSvg>
      {/* the shelf line */}
      <rect x="34" y="140" width="132" height="10" rx="5" fill={SHAPE_INK} />
      {/* the two leaning books */}
      <rect x="58" y="66" width="20" height="70" rx="6" fill={PEACH} transform="rotate(-8 58 66)" />
      <g data-life="sway"><rect x="84" y="60" width="20" height="76" rx="6" fill={MINT} transform="rotate(6 84 60)" /></g>
      {/* the bookend weight */}
      <rect x="118" y="86" width="16" height="44" rx="5" fill={PAPER} stroke={SHAPE_INK} strokeWidth="2.5" />
      {/* the bookmark sun waiting on the floor of the shelf */}
      <circle cx="146" cy="122" r="9" fill={SUN} data-life="breathe" />
    </IllSvg>
  );
}
