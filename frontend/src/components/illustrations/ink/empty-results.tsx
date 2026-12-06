/**
 * r397 B-6 — ink plate «نتائج فارغة» (empty results).
 *
 * Procedural engraved sheet (fixed seed 20261206): the axes of a
 * results chart carrying three dotted ghost bars — the results that
 * haven't arrived — with the gold star where the first one will land.
 * Palette-free via CSS tokens (--text, --gold-ink on ink-seal marks),
 * decorative by default; `title` promotes to role=img. Fixed 400×260
 * viewBox → CLS-safe. RTL: the chart is direction-neutral.
 */
import './ink-plate.css';

/** the plate's fixed procedural seed (seed 20261206). */
export const EMPTY_RESULTS_SEED = 20261206;

/** seeded [0,1) — the engraved strokes never move between renders. */
function seeded(i: number): number {
  const x = Math.sin(i * 61.7 + EMPTY_RESULTS_SEED * 0.001) * 43758.5453;
  return x - Math.floor(x);
}

const j = (i: number) => Math.round((seeded(i) - 0.5) * 4);

/** the three ghost bars sitting on the baseline (x, width). */
const GHOSTS = [
  { x: 132, w: 40 },
  { x: 192, w: 40 },
  { x: 252, w: 40 },
];

export function EmptyResultsPlate({ title }: { title?: string }): JSX.Element {
  return (
    <span
      className="ink-plate"
      role={title === undefined ? undefined : 'img'}
      aria-label={title}
      aria-hidden={title === undefined ? true : undefined}
    >
      <svg
        viewBox="0 0 400 260"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        {/* the inked frame (seeded jitter) */}
        <path
          d={`M${11 + j(1)} ${10 + j(2)}L${389 + j(3)} ${11 + j(4)}L${391 + j(5)} ${249 + j(6)}L${9 + j(7)} ${250 + j(8)}Z`}
          fill="none"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        {/* the chart axes */}
        <path d="M96 52V204H336" fill="none" strokeWidth={2.5} />
        {/* the y-axis ticks (seeded) */}
        {[0, 1, 2, 3].map((i) => (
          <path key={`t${i}`} d={`M96 ${84 + i * 32}l${-10 + j(i + 4)} 0`} fill="none" strokeWidth={1} />
        ))}
        {/* the three dotted ghost bars — results that haven't arrived */}
        {GHOSTS.map((g, i) => (
          <path
            key={i}
            className="ink-ghost"
            d={`M${g.x + j(i + 8)} ${194 - j(i + 12)}h${g.w}v10h-${g.w}Z`}
            fill="none"
            strokeWidth={1.5}
          />
        ))}
        {/* the baseline hatch (seeded) */}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={`b${i}`} d={`M${112 + i * 32} 204l${8 + j(i + 16)} ${12 + j(i + 22)}`} fill="none" strokeWidth={1} />
        ))}
        {/* the gold star where the first result will land + the corner seal */}
        <path className="ink-seal" d="M300 66l5 15 15 5-15 5-5 15-5-15-15-5 15-5Z" fill="none" strokeWidth={1.5} />
        <path className="ink-seal" d="M332 232a8 8 0 1 0 16 0a8 8 0 1 0-16 0" fill="none" strokeWidth={1} />
      </svg>
    </span>
  );
}

export default EmptyResultsPlate;
