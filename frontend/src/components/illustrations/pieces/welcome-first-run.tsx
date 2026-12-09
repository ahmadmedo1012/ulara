/**
 * mk-ill piece: welcome-first-run — «أهلًا بك»
 *
 * world/2 flat-shape scene: the opening door with the first light — a threshold moment, warm and flat.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, SUN, PEACH, PAPER, SHAPE_INK, MINT } from './worldIll';

export default function WelcomeFirstRun() {
  return (
    <IllSvg>
      {/* the first light through the opening door */}
      <path d="M100 40l44 108H56Z" fill={SUN} opacity="0.55" data-life="blink" />
      {/* the opening door */}
      <rect x="52" y="38" width="96" height="118" rx="12" fill={PAPER} stroke={SHAPE_INK} strokeWidth="3" />
      <path d="M100 44v106" stroke={SHAPE_INK} strokeWidth="2.5" strokeDasharray="3 6" strokeLinecap="round" data-life="dash" style={{ ['--dash-to' as string]: '-18' }} />
      {/* the door handle */}
      <circle cx="112" cy="98" r="5" fill={SHAPE_INK} />
      {/* the welcome mat */}
      <ellipse cx="100" cy="164" rx="60" ry="10" fill={PEACH} opacity="0.8" />
      <ellipse cx="100" cy="164" rx="34" ry="6" fill={MINT} opacity="0.7" />
    </IllSvg>
  );
}
