/**
 * MasteryPath — the hero's ONE interactive moment (r413 W1).
 *
 * The r404 hero showed a static «مسار الإتقان · ١٢ من ٢٠» paper card.
 * The world asks for a moment a visitor remembers and can try: dragging
 * the path fills its ring, station by station, and the card closes with
 * a quiet success at twenty. Same honest fixture (١٢ من ٢٠ at rest),
 * same demo disclosure, now touchable and keyboard-operable.
 *
 * Contract:
 * · the control is a native range input (44px tall, keyboard + AT free,
 *   RTL by document direction), labelled «مسار الإتقان»;
 * · every value is a real reason to move it: station count, percent,
 *   and the ring stroke all read the same state;
 * · reduced motion gets the same usable control with no ring
 *   transition — the value still moves, instantly;
 * · decorative geometry (dots, ring) is aria-hidden; the live number
 *   is readable text, not a canvas.
 */
import { useState } from 'react';
import { arDigits } from '../preview/preview-data';
import '../../../../styles/landing/hero-path.css';

const STATIONS = 20;

export default function MasteryPath() {
  const [stations, setStations] = useState(12);
  const pct = Math.round((stations / STATIONS) * 100);
  const complete = stations === STATIONS;

  return (
    <div className="r4-path" data-complete={complete || undefined}>
      <div className="r4-path-head">
        <b>مسار الإتقان</b>
        <span className="r4-path-count">
          <bdi>{arDigits(stations)}</bdi> من <bdi>{arDigits(STATIONS)}</bdi> محطة
        </span>
      </div>

      <div className="r4-path-row">
        <svg viewBox="0 0 44 44" className="r4-ring" aria-hidden="true">
          <circle className="r4-ring-track" cx="22" cy="22" r="18" fill="none" strokeWidth="6" />
          <circle
            className="r4-ring-val"
            cx="22" cy="22" r="18" fill="none" strokeWidth="6"
            strokeLinecap="round" pathLength={100}
            strokeDasharray={`${pct} 100`}
            transform="rotate(-90 22 22)"
          />
        </svg>
        <span className="r4-path-pct"><bdi>{arDigits(pct)}٪</bdi></span>
        <span className="r4-path-hint">{complete ? 'أتممت المسار' : 'اسحب لتملأ الحلقة'}</span>
      </div>

      <input
        className="r4-path-range"
        type="range"
        min={0}
        max={STATIONS}
        step={1}
        value={stations}
        onChange={(e) => setStations(Number(e.currentTarget.value))}
        aria-label="مسار الإتقان: اسحب لتملأ الحلقة"
      />

      <div className="r4-path-dots" aria-hidden="true">
        {Array.from({ length: STATIONS }, (_, i) => (
          <i key={i} data-on={i < stations || undefined} />
        ))}
      </div>

      <span className="r4-path-flag">نموذج توضيحي</span>
    </div>
  );
}
