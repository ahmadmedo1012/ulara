/**
 * mk-ill piece: server-waking — «الخادم يستيقظ»
 *
 * world/2 flat-shape scene: the half-risen sun over the rack — it IS coming up, measured honestly.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, SUN, SKY, SHAPE_INK, PAPER, MINT } from './worldIll';

export default function ServerWaking() {
  return (
    /* r420 A6: viewBox cropped to the drawing's true bounds
     * (measured bbox x52–148, y30–158, +12 pad) — the shared
     * 200×200 shell left ~55% empty bands, which on the
     * maintenance arch plate read as a small stack floating over
     * a tall pink void (the 404 defect of 85a34438, same family).
     * Square seats letterbox via the default meet. */
    <IllSvg viewBox="40 18 120 152">
      {/* the rising sun — half up, honestly half */}
      <circle cx="100" cy="118" r="34" fill={SUN} data-life="rise" />
      <rect x="52" y="118" width="96" height="34" fill={PAPER} />
      {/* the horizon line over the rack */}
      <rect x="52" y="148" width="96" height="10" rx="5" fill={MINT} />
      {/* the rack: three server slots with live dots */}
      <rect x="66" y="30" width="68" height="14" rx="7" fill={SKY} />
      <rect x="66" y="50" width="68" height="14" rx="7" fill={SKY} opacity="0.8" />
      <rect x="66" y="70" width="68" height="14" rx="7" fill={SKY} opacity="0.6" />
      <circle cx="76" cy="37" r="3" fill={SHAPE_INK} data-life="blink" />
      <circle cx="76" cy="57" r="3" fill={SHAPE_INK} opacity="0.7" data-life="blink" style={{ ['--blink-delay' as string]: '-2.5s' }} />
      <circle cx="76" cy="77" r="3" fill={SHAPE_INK} opacity="0.4" data-life="blink" style={{ ['--blink-delay' as string]: '-5s' }} />
    </IllSvg>
  );
}
