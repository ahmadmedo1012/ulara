/**
 * mk-ill piece: forbidden — «محجوب»
 *
 * world/2 flat-shape scene: a door with an amber seal — closed to you, on purpose, calmly.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, PEACH, SHAPE_INK, PAPER, AMBER } from './worldIll';

export default function Forbidden() {
  return (
    /* r420 A6: viewBox cropped to the drawing's true bounds
     * (measured bbox x44–156, y34–174, +12 pad) — the shared
     * 200×200 shell left ~45% empty bands, which on the 403 arch
     * plate read as a small door floating over a tall pink void
     * (the 404 defect of 85a34438, same family). Square seats
     * letterbox via the default meet; nothing else changes. */
    <IllSvg viewBox="32 22 136 164">
      {/* the door frame */}
      <rect x="62" y="34" width="76" height="124" rx="14" fill={PAPER} stroke={SHAPE_INK} strokeWidth="3" />
      {/* the amber seal — the lock disc */}
      <circle cx="100" cy="96" r="24" fill={AMBER} data-life="breathe" />
      <rect x="88" y="92" width="24" height="20" rx="6" fill={SHAPE_INK} />
      <path d="M92 92v-6a8 8 0 0 1 16 0v6" fill="none" stroke={SHAPE_INK} strokeWidth="4" strokeLinecap="round" />
      {/* the door floor */}
      <ellipse cx="100" cy="164" rx="56" ry="10" fill={PEACH} opacity="0.7" />
    </IllSvg>
  );
}
