/**
 * r397 B-6 — ink plate «مقررات فارغة» (empty courses).
 *
 * Procedural engraved sheet (fixed seed 20261206): the 2×2 course-tile
 * grid with ONE dotted ghost tile — the course that hasn't been added —
 * crowned by the gold sparkle (the mk-ill empty-courses grammar, in
 * engraved strokes). Palette-free via CSS tokens (--text, --gold-ink),
 * decorative by default; `title` promotes to role=img. Fixed 400×260
 * viewBox → CLS-safe. RTL: the grid is direction-neutral.
 */
import './ink-plate.css';

/** the plate's fixed procedural seed (seed 20261206). */
export const EMPTY_COURSES_SEED = 20261206;

/** seeded [0,1) — the engraved strokes never move between renders. */
function seeded(i: number): number {
  const x = Math.sin(i * 97.3 + EMPTY_COURSES_SEED * 0.001) * 43758.5453;
  return x - Math.floor(x);
}

const j = (i: number) => Math.round((seeded(i) - 0.5) * 4);

/** three real tiles + the fourth (ghost) slot, on the 400×260 stage. */
const TILES = [
  { x: 112, y: 78 },
  { x: 224, y: 78 },
  { x: 112, y: 148 },
];

export function EmptyCoursesPlate({ title }: { title?: string }): JSX.Element {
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
          d={`M${9 + j(1)} ${11 + j(2)}L${391 + j(3)} ${12 + j(4)}L${389 + j(5)} ${249 + j(6)}L${10 + j(7)} ${248 + j(8)}Z`}
          fill="none"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        {/* the three real tiles (seeded seat jitter) */}
        {TILES.map((t, i) => (
          <path key={i} d={`M${t.x + j(i + 2)} ${t.y + j(i + 6)}h64v48h-64Z`} fill="none" strokeWidth={2} />
        ))}
        {/* hatched shading on the first tile (seeded diagonals) */}
        {[0, 1, 2, 3].map((i) => (
          <path key={`h${i}`} d={`M${118 + i * 15} 122L${136 + i * 15 + j(i + 12)} ${82 + j(i + 16)}`} fill="none" strokeWidth={1} />
        ))}
        {/* the dotted ghost tile — the course-to-be */}
        <path className="ink-ghost" d="M224 148h64v48h-64Z" fill="none" strokeWidth={1.5} />
        {/* the gold sparkle crowning the ghost slot */}
        <path className="ink-seal" d="M300 128l4 12 12 4-12 4-4 12-4-12-12-4 12-4Z" fill="none" strokeWidth={1.5} />
        {/* the hatched ground + the corner seal */}
        <path d="M72 226H328" fill="none" strokeWidth={1} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={`g${i}`} d={`M${96 + i * 40} 226l${8 + j(i + 24)} ${10 + j(i + 28)}`} fill="none" strokeWidth={1} />
        ))}
        <path className="ink-seal" d="M340 40a8 8 0 1 0 16 0a8 8 0 1 0-16 0" fill="none" strokeWidth={1} />
      </svg>
    </span>
  );
}

export default EmptyCoursesPlate;
