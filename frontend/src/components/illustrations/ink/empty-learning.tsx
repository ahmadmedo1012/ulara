/**
 * r397 B-6 — ink plate «تعلّم فارغ» (empty learning).
 *
 * Procedural engraved sheet (fixed seed 20261206): the open book on a
 * hatched ground, the dotted slot where the first lesson lands, and
 * the gold sparkle on the lesson-to-come — palette-free (paint via CSS
 * tokens: --text ink, --gold-ink on the ink-seal marks). Decorative by
 * default (aria-hidden, like the mk-ill kit); pass `title` for role=img
 * with an Arabic accessible name. Fixed 400×260 viewBox → zero layout
 * shift (CLS-safe). RTL: centred composition, direction-neutral.
 */
import './ink-plate.css';

/** the plate's fixed procedural seed (seed 20261206). */
export const EMPTY_LEARNING_SEED = 20261206;

/** seeded [0,1) — the engraved strokes never move between renders. */
function seeded(i: number): number {
  const x = Math.sin(i * 127.1 + EMPTY_LEARNING_SEED * 0.001) * 43758.5453;
  return x - Math.floor(x);
}

const j = (i: number) => Math.round((seeded(i) - 0.5) * 4);

export function EmptyLearningPlate({ title }: { title?: string }): JSX.Element {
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
          d={`M${10 + j(1)} ${12 + j(2)}L${390 + j(3)} ${10 + j(4)}L${392 + j(5)} ${248 + j(6)}L${8 + j(7)} ${250 + j(8)}Z`}
          fill="none"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        {/* the hatched ground the book rests on */}
        <path d="M64 216H336" fill="none" strokeWidth={2} />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <path key={i} d={`M${80 + i * 30} 216l${10 + j(i + 10)} ${14 + j(i + 20)}`} fill="none" strokeWidth={1} />
        ))}
        {/* the open book — two pages on the centre spine */}
        <path d="M200 192L120 174Q110 170 114 160L192 146Q200 144 200 154Z" fill="none" strokeWidth={2.5} />
        <path d="M200 192L280 174Q290 170 286 160L208 146Q200 144 200 154Z" fill="none" strokeWidth={2.5} />
        {/* the hatched page rules (seeded) */}
        {[0, 1, 2].map((i) => (
          <path key={`l${i}`} d={`M${134 + i * 3} ${166 + i * 7}L${182 + j(i + 30)} ${158 + i * 7}`} fill="none" strokeWidth={1} />
        ))}
        {[0, 1, 2].map((i) => (
          <path key={`r${i}`} d={`M${266 - i * 3} ${166 + i * 7}L${218 + j(i + 40)} ${158 + i * 7}`} fill="none" strokeWidth={1} />
        ))}
        {/* the dotted slot where the first lesson lands */}
        <path className="ink-ghost" d="M158 74h84v38h-84Z" fill="none" strokeWidth={1.5} />
        {/* the gold sparkle on the lesson-to-come + the corner seal */}
        <path className="ink-seal" d="M270 60l4 12 12 4-12 4-4 12-4-12-12-4 12-4Z" fill="none" strokeWidth={1.5} />
        <path className="ink-seal" d="M323 228a9 9 0 1 0 18 0a9 9 0 1 0-18 0" fill="none" strokeWidth={1} />
      </svg>
    </span>
  );
}

export default EmptyLearningPlate;
