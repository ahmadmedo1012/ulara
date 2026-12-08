/**
 * mk-ill piece: empty-list — «القائمة فارغة»
 *
 * world/2 flat-shape scene: an empty tray waiting for its first entry — the dotted slot shows where it lands.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, MINT, PAPER, SHAPE_INK, Dots } from './worldIll';

export default function EmptyList() {
  return (
    <IllSvg>
      {/* the ground */}
      <ellipse cx="100" cy="160" rx="70" ry="12" fill={MINT} opacity="0.6" />
      {/* the tray */}
      <rect x="55" y="70" width="90" height="66" rx="14" fill={PAPER} stroke={SHAPE_INK} strokeWidth="2.5" />
      {/* the dotted slot where the first entry lands */}
      <rect x="68" y="86" width="64" height="18" rx="9" fill="none" stroke={SHAPE_INK} strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" data-life="dash" style={{ ['--dash-to' as string]: '-8' }} />
      {/* the floating pen waiting beside it */}
      <g data-life="sway">
        <rect x="112" y="40" width="34" height="10" rx="5" fill={SHAPE_INK} transform="rotate(-24 112 40)" />
        <circle cx="146" cy="28" r="6" fill={SHAPE_INK} />
      </g>
      <g data-life="drift"><Dots x={30} y={34} /></g>
    </IllSvg>
  );
}
