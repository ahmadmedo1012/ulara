/**
 * mk-ill piece: error-generic — «حدث خطأ»
 *
 * world/2 flat-shape scene: a sheet with a torn corner and a dot burst — something interrupted the page.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, PAPER, DANGER, SHAPE_INK, SUN } from './worldIll';

export default function ErrorGeneric() {
  return (
    /* r420 A6: viewBox cropped to the drawing's true bounds
     * (measured bbox x44–165.5, y48–156, +12 pad) — the shared
     * 200×200 shell left ~50% empty bands, which on the 500 arch
     * plate read as a small sheet floating over a tall pink void
     * (the 404 defect of 85a34438, same family). Square seats
     * letterbox via the default meet; nothing else changes. */
    <IllSvg viewBox="32 36 146 132">
      {/* the sheet with the torn corner */}
      <path d="M56 48h72a12 12 0 0 1 12 12v84a12 12 0 0 1-12 12H56a12 12 0 0 1-12-12V60a12 12 0 0 1 12-12Z" fill={PAPER} stroke={SHAPE_INK} strokeWidth="2.5" />
      <g data-life="sway"><path d="M128 48l14 16-8 4-6 12-8-10-4 10-8-16Z" fill={DANGER} opacity="0.85" /></g>
      {/* the interrupted lines */}
      <rect x="62" y="80" width="44" height="8" rx="4" fill={SHAPE_INK} opacity="0.25" />
      <rect x="62" y="98" width="60" height="8" rx="4" fill={SHAPE_INK} opacity="0.25" />
      <rect x="62" y="116" width="30" height="8" rx="4" fill={SHAPE_INK} opacity="0.25" />
      {/* the dot burst */}
      <circle cx="150" cy="66" r="6" fill={DANGER} data-life="blink" />
      <circle cx="162" cy="84" r="3.5" fill={SUN} data-life="blink" style={{ ['--blink-delay' as string]: '-2.5s' }} />
      <circle cx="146" cy="96" r="2.5" fill={SHAPE_INK} data-life="blink" style={{ ['--blink-delay' as string]: '-5s' }} />
    </IllSvg>
  );
}
