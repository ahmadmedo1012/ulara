import { useMemo } from 'react';
import { LevelBadge } from '../gamification/LevelBadge';
import { formatNum } from '../../utils/numbers';

/**
 * MasteryPathMap — r404 W2: «مسار الإتقان» as a LIVING MAP.
 *
 * Four academic phases × five stations (twenty rungs, the same
 * LEVEL_NAMES economy the page owns), laid out as an RTL serpentine:
 * the path enters from the top-right (reading order), snakes a row at
 * a time, and draws itself up to the student's CURRENT station on the
 * gentle spring (stroke-dashoffset, transform/opacity only). Passed
 * stations carry sealed orbs (the existing LevelBadge); the current
 * station pulses with the one amber signal; future stations stay
 * hollow hairlines.
 *
 * A11y contract: the SVG is decorative (aria-hidden); the ORDERED
 * LIST stays the semantic surface — every station is a list item with
 * its number + name, exactly as the flat ladder carried them. Reduced
 * motion: the draw-in and the pulse collapse (still-path + still
 * glow, states readable without motion).
 */

/** Physical station coordinates in a 500×400 viewBox — serpentine for
 * RTL reading order (row 1 right→left, row 2 left→right, …). */
const COLS = 5;
const ROWS = 4;
const W = 500;
const H = 400;
const COL_W = W / COLS;
const ROW_H = H / ROWS;

export function stationPos(s: number): { x: number; y: number; row: number; col: number } {
  const idx = s - 1;
  const row = Math.floor(idx / COLS); // 0..3
  const i = idx % COLS; // 0..4 within the row
  // serpentine: even rows start at inline-start (right in RTL),
  // odd rows reverse — the trail never crosses itself.
  const col = row % 2 === 0 ? i : COLS - 1 - i;
  const x = W - (col + 0.5) * COL_W;
  const y = (row + 0.5) * ROW_H;
  return { x, y, row, col };
}

interface MasteryPathMapProps {
  /** The student's real level (1..20; 0 = not started). */
  current: number;
  /** The twenty rung names (LEVEL_NAMES). */
  names: readonly string[];
  /** The four phase labels (LEVEL_TIER_GROUPS). */
  groups: readonly string[];
}

export function MasteryPathMap({ current, names, groups }: MasteryPathMapProps) {
  const { pathD, totalLen, drawnLen } = useMemo(() => {
    const pts = names.map((_, i) => stationPos(i + 1));
    const segmentLengths: number[] = [];
    let d = '';
    let previous: ReturnType<typeof stationPos> | undefined;
    for (const point of pts) {
      d += `${previous ? ' L' : 'M'} ${point.x} ${point.y}`;
      if (previous) {
        segmentLengths.push(Math.hypot(point.x - previous.x, point.y - previous.y));
      }
      previous = point;
    }
    const total = segmentLengths.reduce((sum, length) => sum + length, 0);
    const clamped = Math.max(0, Math.min(current, names.length));
    const drawn = segmentLengths
      .slice(0, Math.max(0, clamped - 1))
      .reduce((sum, length) => sum + length, 0);
    return { pathD: d, totalLen: total, drawnLen: drawn };
  }, [names, current]);
  const drawnFrac = totalLen > 0 ? drawnLen / totalLen : 0;

  return (
    <div className="r404-map" data-current={current > 0 ? current : 'none'}>
      {/* the map's own readout line — where you are on the trail */}
      {(current > 0) && (
        <div className="r404-map-head" aria-hidden="true">
          <span className="r404-map-head-title">
            المحطة {formatNum(current)} من {formatNum(names.length)}
          </span>
          <span className="r404-map-head-tier">
            {groups[Math.min(Math.max(Math.floor((current - 1) / 5), 0), groups.length - 1)]}
          </span>
        </div>
      )}
      {/* the board: the drawn trail UNDER the stations grid + the
          phase rail — the svg spans exactly this board, never the
          head line */}
      <div className="r404-map-board">
      <svg // allow-emoji: the drawn serpentine trail is diagram authoring (the landing light-path class), not UI iconography
        className="r404-map-svg"
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden="true"
        focusable="false"
      >
        <path className="r404-map-track" d={pathD} />
        <path
          className="r404-map-progress"
          d={pathD}
          pathLength={1}
          style={{ strokeDasharray: '1', strokeDashoffset: String(1 - drawnFrac) }}
        />
      </svg>
      <ol className="r404-map-stations" aria-label="مسار الإتقان — عشرون محطة">
        {names.map((n, i) => {
          const s = i + 1;
          const { row, col } = stationPos(s);
          const gridCol = row % 2 === 0 ? col + 1 : COLS - col;
          const earned = current > 0 && s <= current;
          const isCurrent = s === current;
          return (
            <li
              key={n}
              className="r404-map-station"
              data-earned={earned ? 'true' : 'false'}
              data-current={isCurrent ? 'true' : 'false'}
              style={{
                gridRow: row + 1,
                gridColumn: gridCol,
                ['--r404-station-i' as string]: String(i),
              }}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <LevelBadge level={i} size={s === current ? 46 : 34} />
              <span className="r404-map-idx" dir="ltr">{formatNum(s)}</span>
              <span className="r404-map-name">{n}</span>
              {isCurrent && <span className="visually-hidden"> — المحطة الحالية</span>}
            </li>
          );
        })}
      </ol>
      {/* the phase rail — one label per row, at the inline-start edge */}
      <div className="r404-map-phases" aria-hidden="true">
        {groups.map((g, r) => (
          <span key={g} style={{ gridRow: r + 1 }}>{g}</span>
        ))}
      </div>
      </div>
      <span className="visually-hidden">
        {current > 0
          ? `المحطة ${formatNum(current)} من ${formatNum(20)}`
          : 'لم يبدأ المسار بعد'}
      </span>
    </div>
  );
}
