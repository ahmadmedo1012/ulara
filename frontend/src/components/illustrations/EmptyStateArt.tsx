/**
 * EmptyStateArt — the r389 state-illustration compositions.
 *
 * THREE original inline-SVG scenes in the house duotone language —
 * indigo ink line work, warm paper, the ONE amber signal — plus the
 * single place the house mascot is allowed to live: empty and error
 * states (DESIGN.md «الشخصية» rule). No scene elsewhere may mount
 * this character.
 *
 * The compositions:
 * · empty   — an open sheet with ghost rows and the dotted slot where
 *             the first entry lands; the mascot stands in that slot
 *             («القائمة فارغة — البنية جاهزة»).
 * · error   — a slipped page over an open one and a dashed route that
 *             dead-ends at a small gap with the amber alert tab; the
 *             mascot peeks over the page's edge (the 404-family state).
 * · offline — a paper cloud with a dashed lead and an amber slash
 *             across the signal arcs; the mascot holds the lead's end
 *             (the connection state).
 *
 * Contract (the mk-ill rules, kept):
 * · colours ONLY via the kit's CSS custom-property bindings
 *   (var(--ill-*)/var(--accent)/var(--gold)/var(--neutral-100)) —
 *   light/dark/prefers-contrast adaptation is the token cascade; no
 *   theme listener, no raw colour anywhere.
 * · decorative BY DEFAULT (aria-hidden). Passing `title` promotes the
 *   scene to role="img" with that Arabic string as its name — a
 *   role="img" without a name is a contract violation, so `title` is
 *   the only way out of decorative.
 * · direction-neutral: every composition is centred/mirror-safe, so
 *   RTL needs no mirroring logic and no `dir` prop.
 * · `mascot={false}` hides the character and leaves the composition
 *   whole — each scene composes correctly without it.
 * · motion: the mascot's calm ambient bob lives in
 *   styles/illustrations/empty-state-art.css and dies under
 *   prefers-reduced-motion; nothing else in the scenes moves.
 */
import type { ReactNode } from 'react';
import {
  dotted,
  GOLD,
  ILL_PAPER,
  ILL_STROKE,
  IllSvg,
  NEUTRAL_100,
} from './pieces/shell';
import '../../styles/illustrations/empty-state-art.css';

export type EmptyStateArtKind = 'empty' | 'error' | 'offline';

export type EmptyStateArtProps = {
  /** which composition to mount */
  kind: EmptyStateArtKind;
  /** promote the scene to role="img" with this accessible name */
  title?: string;
  /** the mascot slot — pass false to hide the character (default: shown) */
  mascot?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

/**
 * مِداد — the house ink-drop scholar. A teardrop of ink with paper
 * eyes and the amber sparkle on its head: knowledge, warmly kept.
 * Drawn at the origin (body spans ±14), positioned per scene.
 */
function Mascot(): ReactNode {
  return (
    <g className="empty-state-art-mascot">
      {/* the drop */}
      <path
        d="M0-20C6-14 12-8 12 0 12 9 6 14 0 14-6 14-12 9-12 0-12-8-6-14 0-20Z"
        fill={ILL_STROKE}
      />
      {/* paper eyes */}
      <circle cx="-4" cy="-2" r="1.8" fill={ILL_PAPER} />
      <circle cx="4" cy="-2" r="1.8" fill={ILL_PAPER} />
      {/* the amber sparkle it earned */}
      <path
        d="M9-16l1.1 2.9L13-12l-2.9 1.1L9-8l-1.1-2.9L5-12l2.9-1.1z"
        fill={GOLD}
      />
    </g>
  );
}

/** empty — «القائمة فارغة» … the structure is ready, the first entry will land. */
function EmptyScene({ mascot }: { mascot: boolean }): ReactNode {
  return (
    <>
      {/* the amber bookmark tab (drawn first, the sheet overlaps it) */}
      <rect x="88" y="22" width="24" height="14" fill={GOLD} />
      {/* the sheet */}
      <rect
        x="50"
        y="30"
        width="100"
        height="130"
        fill={ILL_PAPER}
        stroke={ILL_STROKE}
        strokeWidth="2"
      />
      {/* ghost rows — the quiet structure */}
      <rect x="72" y="52" width="56" height="10" fill={NEUTRAL_100} />
      <rect x="64" y="74" width="72" height="10" fill={NEUTRAL_100} />
      <rect x="72" y="96" width="56" height="10" fill={NEUTRAL_100} />
      {/* the dotted slot where the first entry lands — the mascot stands in it */}
      <rect
        x="60"
        y="120"
        width="80"
        height="32"
        fill="none"
        {...dotted(ILL_STROKE, '0.55')}
      />
      {mascot && (
        <g transform="translate(100 136)">
          <Mascot />
        </g>
      )}
    </>
  );
}

/** error — «لم نجد الصفحة» … a slipped page and a route that dead-ends. */
function ErrorScene({ mascot }: { mascot: boolean }): ReactNode {
  return (
    <>
      {/* the mascot peeks from BEHIND the page — drawn first, its head
          rises well above the page's top edge */}
      {mascot && (
        <g transform="translate(124 34)">
          <Mascot />
        </g>
      )}
      {/* the slipped sheet behind — it slides out past the page's edge */}
      <path
        d="M74 62 156 54 160 152 78 160Z"
        fill={NEUTRAL_100}
        stroke={ILL_STROKE}
        strokeWidth="2"
      />
      {/* the open page */}
      <rect
        x="52"
        y="44"
        width="96"
        height="112"
        fill={ILL_PAPER}
        stroke={ILL_STROKE}
        strokeWidth="2"
      />
      {/* the dashed route that walks off the edge — and stops at the gap */}
      <path
        d="M66 100H96"
        fill="none"
        {...dotted(ILL_STROKE, '0.8', '0.1 6')}
      />
      <path
        d="M120 100H134"
        fill="none"
        {...dotted(ILL_STROKE, '0.8', '0.1 6')}
      />
      {/* the dead-end gap — two facing strokes */}
      <path
        d="M104 92v16"
        stroke={ILL_STROKE}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M116 92v16"
        stroke={ILL_STROKE}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* the amber alert tab with its ink exclamation */}
      <rect x="66" y="56" width="26" height="15" fill={GOLD} />
      <rect x="78" y="59" width="3" height="6" fill={ILL_STROKE} />
      <rect x="78" y="67" width="3" height="2" fill={ILL_STROKE} />
    </>
  );
}

/** offline — «لا يوجد اتصال» … the cloud, a dashed lead, the amber slash. */
function OfflineScene({ mascot }: { mascot: boolean }): ReactNode {
  return (
    <>
      {/* the paper cloud */}
      <path
        d="M62 92a22 22 0 0 1 5-43 26 26 0 0 1 50-4 20 20 0 0 1 21 20 18 18 0 0 1-18 18H70a16 16 0 0 1-8 9Z"
        fill={ILL_PAPER}
        stroke={ILL_STROKE}
        strokeWidth="2"
      />
      {/* the silent signal arcs — struck through by the ONE amber slash */}
      <path
        d="M86 116a14 14 0 0 1 28 0"
        fill="none"
        {...dotted(ILL_STROKE, '0.8')}
      />
      <path
        d="M92 116a8 8 0 0 1 16 0"
        fill="none"
        {...dotted(ILL_STROKE, '0.8')}
      />
      <path
        d="M84 122l32-12"
        stroke={GOLD}
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* the dashed lead down to the mascot */}
      <path
        d="M100 124v16"
        fill="none"
        {...dotted(ILL_STROKE, '0.8', '0.1 6')}
      />
      {mascot && (
        <g transform="translate(100 152)">
          <Mascot />
        </g>
      )}
    </>
  );
}

const SCENES: Record<EmptyStateArtKind, (p: { mascot: boolean }) => ReactNode> = {
  empty: EmptyScene,
  error: ErrorScene,
  offline: OfflineScene,
};

export function EmptyStateArt({
  kind,
  title,
  mascot = true,
  size = 'md',
  className,
}: EmptyStateArtProps): JSX.Element {
  const Scene = SCENES[kind];
  const cls = [
    'empty-state-art',
    size !== 'md' ? `empty-state-art--${size}` : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={cls}>
      <span
        role={title === undefined ? undefined : 'img'}
        aria-label={title}
        aria-hidden={title === undefined ? true : undefined}
        className="empty-state-art-scene"
      >
        <IllSvg>
          <Scene mascot={mascot} />
        </IllSvg>
      </span>
    </span>
  );
}
