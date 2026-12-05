/**
 * seals — original ULARA academic seal drawings (r395 print kit).
 *
 * The seal is drawn from the identity's own geometry: concentric
 * rings (the mastery-track rings of the r374 voice), the 22px-radius
 * family as the toothed rim, and the duotone ink register. No
 * third-party path data — every arc is this file's own construction.
 * Tokens only: ink var(--accent), paper var(--surface), the ONE
 * amber var(--gold) for the centre glyph seat. B/W-safe: the mark
 * reads by SHAPE (ring counts), never by colour alone.
 *
 * Consumed by the printable documents (components/paper/**) and the
 * on-screen achievements seats that want the same emblem.
 */

export function AcademicSeal({
  size = 96,
  label,
  className,
}: {
  /** Rendered diameter in px. */
  size?: number;
  /** The centre word (institution short name), set on the ring. */
  label?: string;
  className?: string;
}): JSX.Element {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={label ? `ختم أكاديمي — ${label}` : 'الختم الأكاديمي'}
      focusable="false"
    >
      {/* rim: the toothed ring — 24 teeth at the 22-radius family */}
      <g className="seal-rim">
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i * Math.PI) / 12;
          const x1 = 60 + Math.cos(a) * 52;
          const y1 = 60 + Math.sin(a) * 52;
          const x2 = 60 + Math.cos(a) * 58;
          const y2 = 60 + Math.sin(a) * 58;
          return <line key={`t-${i}`} x1={x1} x2={x2} y1={y1} y2={y2} />;
        })}
      </g>
      <circle className="seal-ring" cx="60" cy="60" r="49" />
      <circle className="seal-ring seal-ring--inner" cx="60" cy="60" r="38" />
      {/* the centre glyph: an open book drawn as two arcs + a spine */}
      <g className="seal-mark">
        <path d="M 38 66 Q 49 58 60 66 Q 71 58 82 66 L 82 62 Q 71 54 60 62 Q 49 54 38 62 Z" />
        <line x1="60" y1="62" x2="60" y2="70" />
      </g>
      {label ? (
        <path id="seal-text-arc" className="seal-textpath-arc" d="M 18 60 A 42 42 0 0 1 102 60" fill="none" />
      ) : null}
      {label ? (
        <text className="seal-text">
          <textPath href="#seal-text-arc" startOffset="50%" textAnchor="middle">
            {label}
          </textPath>
        </text>
      ) : null}
    </svg>
  );
}
