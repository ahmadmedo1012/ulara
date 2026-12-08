/**
 * mk-ill piece: empty-courses — «لا مقررات»
 *
 * world/2 flat-shape scene: stacked plates not yet opened — the layers are ready, the first cover is blank.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, LILAC, SKY, SUN, SHAPE_INK, PAPER } from './worldIll';

export default function EmptyCourses() {
  return (
    <IllSvg>
      <g data-life="breathe">
        <rect x="30" y="128" width="120" height="34" rx="12" fill={LILAC} />
        <rect x="42" y="94" width="96" height="34" rx="12" fill={SKY} />
        <rect x="54" y="60" width="72" height="34" rx="12" fill={SUN} />
      </g>
      {/* the blank cover plate */}
      <rect x="64" y="66" width="52" height="22" rx="8" fill={PAPER} opacity="0.9" />
      <circle cx="116" cy="47" r="5" fill={SHAPE_INK} data-life="blink" />
    </IllSvg>
  );
}
