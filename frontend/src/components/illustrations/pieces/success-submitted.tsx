/**
 * mk-ill piece: success-submitted — «تمّ الإرسال»
 *
 * world/2 flat-shape scene: the paper plane leaving with the check seal — sent, confirmed, done.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, SKY, MINT, SHAPE_INK, SUN } from './worldIll';

export default function SuccessSubmitted() {
  return (
    <IllSvg>
      {/* the flight trail */}
      <path d="M40 140c26-6 44-18 58-34" fill="none" stroke={SKY} strokeWidth="5" strokeDasharray="1 9" strokeLinecap="round" data-life="dash" style={{ ['--dash-to' as string]: '-20' }} />
      {/* the plane */}
      <path d="M98 60l44 18-44 18 12-18Z" fill={MINT} stroke={SHAPE_INK} strokeWidth="2.5" strokeLinejoin="round" data-life="drift" />
      {/* the check seal */}
      <circle cx="58" cy="146" r="18" fill={SUN} data-life="stamp" />
      <path d="M50 146l5 5 10-11" fill="none" stroke={SHAPE_INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" pathLength={100} data-life="draw" />
    </IllSvg>
  );
}
