/**
 * mk-ill piece: offline — «غير متصل»
 *
 * world/2 flat-shape scene: the cloud with a severed link — the line is cut, the cloud stays calm.
 * Original ULARA art — bold flat shapes in the decorative --w-shape-*
 * palette with ink details. Decorative (aria-hidden via the shell);
 * centred composition, direction-neutral.
 */
import { IllSvg, SKY, SHAPE_INK, PAPER, PEACH } from './worldIll';

export default function Offline() {
  return (
    /* r420 A6: viewBox cropped to the drawing's true bounds
     * (measured bbox x47–150.5, y32.9–171, +12 pad) — the shared
     * 200×200 shell left ~50% empty bands (the 404 defect of
     * 85a34438, same family). Square seats letterbox via the
     * default meet; nothing else changes. */
    <IllSvg viewBox="35 20 128 164">
      {/* the cloud */}
      <g data-life="drift"><path d="M66 108a26 26 0 0 1 6-51 30 30 0 0 1 56-8 24 24 0 0 1 8 46Z" fill={SKY} /></g>
      {/* the severed link */}
      <path d="M74 126c10 0 10-14 20-14s10 14 20 14" fill="none" stroke={SHAPE_INK} strokeWidth="6" strokeLinecap="round" />
      {/* the break */}
      <rect x="92" y="108" width="6" height="10" rx="3" fill={PEACH} />
      {/* the plug end falling */}
      <circle cx="100" cy="164" r="7" fill={PAPER} stroke={SHAPE_INK} strokeWidth="3" data-life="rise" />
    </IllSvg>
  );
}
