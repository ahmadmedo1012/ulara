/**
 * mk-ill piece: empty-search — «لا نتائج»
 *
 * world/2 flat-shape scene: a magnifier over a paper sheet — the query ran, the page stayed blank.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, SKY, PAPER, SHAPE_INK, PEACH } from './worldIll';

export default function EmptySearch() {
  return (
    <IllSvg>
      {/* the sheet */}
      <rect x="52" y="44" width="80" height="104" rx="12" fill={PAPER} stroke={SHAPE_INK} strokeWidth="2.5" />
      {/* the blank result lines */}
      <rect x="66" y="66" width="44" height="8" rx="4" fill={SKY} opacity="0.55" />
      <rect x="66" y="84" width="52" height="8" rx="4" fill={SKY} opacity="0.55" data-life="blink" />
      <rect x="66" y="102" width="34" height="8" rx="4" fill={SKY} opacity="0.55" />
      {/* the magnifier — nothing found (it sways, still looking) */}
      <g data-life="sway">
        <circle cx="128" cy="128" r="26" fill="none" stroke={SHAPE_INK} strokeWidth="6" />
        <rect x="144" y="144" width="26" height="9" rx="4.5" fill={SHAPE_INK} transform="rotate(-45 144 144)" />
        <circle cx="128" cy="128" r="12" fill={PEACH} opacity="0.5" />
      </g>
    </IllSvg>
  );
}
