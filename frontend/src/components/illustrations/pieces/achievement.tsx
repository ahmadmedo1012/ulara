/**
 * mk-ill piece: achievement — «إنجاز»
 *
 * world/2 flat-shape scene: the one gold-disc piece: a medal with rays — the r197 gold canon, world-tuned.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, SUN, SHAPE_INK, PEACH, MINT } from './worldIll';

export default function Achievement() {
  return (
    <IllSvg>
      {/* the rays */}
      <g stroke={SUN} strokeWidth="5" strokeLinecap="round" opacity="0.8" data-life="blink">
        <path d="M100 30v-12" /><path d="M136 44l9-9" /><path d="M64 44l-9-9" />
        <path d="M150 84h12" /><path d="M38 84h-12" />
      </g>
      {/* the medal disc */}
      <circle cx="100" cy="92" r="34" fill={SUN} stroke={SHAPE_INK} strokeWidth="3" data-life="breathe" />
      <circle cx="100" cy="92" r="24" fill="none" stroke={SHAPE_INK} strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
      {/* the star mark */}
      <path d="M100 76l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2Z" fill={SHAPE_INK} />
      {/* the ribbon tails */}
      <path d="M86 122l-8 26 22-12 22 12-8-26Z" fill={PEACH} data-life="sway" />
      <circle cx="132" cy="70" r="6" fill={MINT} />
    </IllSvg>
  );
}
