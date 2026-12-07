/**
 * BeatPlate — the printmaking composition behind every story beat (r397).
 *
 * The brief's Part 5 shot list asks for ONE visual system with five reusable
 * layouts: FIELD (flat colour + monumental type), DESK (split page with a
 * figure), PLATE (framed plate + caption), MAP (paper map) and DOOR (ink
 * door). This component is that system: a full-bleed engraved plate whose
 * flat colour field covers the viewport, with halftone shade, a bold carved
 * silhouette, a 1–2px crimson misregistration and a cropped monumental
 * ghost-word — drawn with tokens only, no raster assets.
 *
 * It is purely decorative (aria-hidden): the readable chapter title, the
 * caption and every control live in the shell above it, so the plate can
 * never swallow text or hit-testing.
 */
import type { CSSProperties } from 'react';

export type BeatArchetype =
  | 'opening'
  | 'threshold'
  | 'chaos'
  | 'mountain'
  | 'deadline'
  | 'scan'
  | 'night'
  | 'mantra'
  | 'thread'
  | 'map'
  | 'plate'
  | 'standards'
  | 'door';

/** chapter index → archetype (the 24-beat shot list, Part 5.2) */
export function archetypeForChapter(chapter: number): BeatArchetype {
  if (chapter === 0) return 'opening';
  if (chapter === 1) return 'threshold';
  if (chapter === 2) return 'chaos';
  if (chapter === 3) return 'mountain';
  if (chapter === 4) return 'deadline';
  if (chapter === 5) return 'scan';
  if (chapter === 6) return 'night';
  if (chapter === 7) return 'mantra';
  if (chapter >= 8 && chapter <= 10) return 'thread';
  if (chapter >= 11 && chapter <= 15) return 'map';
  if (chapter >= 16 && chapter <= 21) return 'plate';
  if (chapter === 22) return 'standards';
  return 'door';
}

const FIELD_LINES = ['اقرأ بعمق', 'مارس بدقّة', 'أتقن بثبات'] as const;

/** the ghost word cropped at the frame edge — one per archetype */
const GHOST: Record<BeatArchetype, string> = {
  opening: 'أُلارا',
  threshold: 'الباب',
  chaos: 'بلا خريطة',
  mountain: 'التصحيح',
  deadline: 'موعد',
  scan: 'من؟',
  night: 'ليلة',
  mantra: '',
  thread: 'الخيط',
  map: 'المسار',
  plate: 'المجموعة',
  standards: 'المعايير',
  door: 'ابدأ',
};

/** bold carved silhouettes — solid ink shapes, minimal face marks */
function Figure({ kind }: { kind: 'student' | 'professor' | 'dean' }) {
  if (kind === 'professor') {
    return (
      <g>
        {/* seated professor at a ledger, shoulders hunched over the page */}
        <path d="M120 900V742q0-96 78-134l44-20 44 20q78 38 78 134v158Z" />
        <circle cx="242" cy="524" r="62" />
        <path d="M204 486q38-26 76 0l-10 18h-56Z" />
        <path d="M186 560h112v10H186Z" />
        <path d="M62 742h360v18H62Z" />
        <path d="M150 760h180v86H150Z" opacity="0.35" />
      </g>
    );
  }
  if (kind === 'dean') {
    return (
      <g>
        {/* standing dean, wide shoulders, framed standards board behind */}
        <path d="M118 900V690q0-84 70-112l54-22 54 22q70 28 70 112v210Z" />
        <circle cx="242" cy="500" r="58" />
        <path d="M170 462h144v14H170Z" />
        <path d="M226 600h32v120h-32Z" opacity="0.4" />
      </g>
    );
  }
  return (
    <g>
      {/* student: slumped shoulders, satchel at the hip, hair carved out */}
      <path d="M126 900V726q0-92 74-126l42-18 42 18q74 34 74 126v174Z" />
      <circle cx="242" cy="512" r="60" />
      <path d="M186 470q56-44 112 0l-8 20q-48-30-96 0Z" />
      <path d="M286 742h66v96h-62q-18-24-4-96Z" opacity="0.33" />
      <path d="M196 586h92v8h-92Z" opacity="0.5" />
    </g>
  );
}

interface BeatPlateProps {
  readonly chapter: number;
  readonly figure?: 'student' | 'professor' | 'dean';
}

export function BeatPlate({ chapter, figure = 'student' }: BeatPlateProps) {
  const archetype = archetypeForChapter(chapter);
  const ghost = GHOST[archetype];
  const style = { '--plate-ch': chapter } as CSSProperties;

  return (
    <div className={`exp-beat-plate exp-beat-plate--${archetype}`} style={style} data-archetype={archetype} aria-hidden="true">
      <svg className="exp-beat-plate-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <pattern id="exp-halftone" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="2.6" className="exp-beat-plate-dot" />
            <circle cx="11" cy="11" r="1.4" className="exp-beat-plate-dot exp-beat-plate-dot--faint" />
          </pattern>
          <pattern id="exp-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="10" className="exp-beat-plate-hatch" strokeWidth="2" />
          </pattern>
        </defs>

        {/* 1 · the flat colour field — 40–70 % of the frame */}
        <rect width="1440" height="900" className="exp-beat-plate-field" />

        {/* 2 · halftone / hatch shade bands */}
        {archetype !== 'mantra' && archetype !== 'door' && (
          <>
            <rect width="520" height="900" fill="url(#exp-halftone)" opacity="0.34" />
            <rect x="1180" width="260" height="900" fill="url(#exp-hatch)" opacity="0.34" />
          </>
        )}
        {(archetype === 'deadline' || archetype === 'door' || archetype === 'mantra') && (
          <rect width="1440" height="900" fill="url(#exp-halftone)" opacity="0.18" />
        )}

        {/* 3 · the figure with 1–2px crimson misregistration */}
        {archetype !== 'mantra' && archetype !== 'map' && archetype !== 'plate' && (
          <g className="exp-beat-plate-figure" transform={archetype === 'door' ? 'translate(1010 120) scale(1.15)' : 'translate(40 60) scale(1.05)'}>
            <g className="exp-beat-plate-misreg">
              <Figure kind={figure} />
            </g>
            <g>
              <Figure kind={figure} />
            </g>
          </g>
        )}

        {/* 4 · the irregular inked frame */}
        <path
          className="exp-beat-plate-frame"
          d="M28 24 Q 720 14 1412 26 Q 1422 450 1410 876 Q 720 886 30 874 Q 18 450 28 24 Z"
          fill="none"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
        <path
          className="exp-beat-plate-frame exp-beat-plate-misreg"
          d="M32 28 Q 720 18 1408 30 Q 1418 450 1406 872 Q 720 882 34 870 Q 22 450 32 28 Z"
          fill="none"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />

        {/* 5 · the crop marks */}
        <path
          className="exp-beat-plate-mark"
          d="M60 60h34M60 60v34M1380 60h-34M1380 60v34M60 840h34M60 840v-34M1380 840h-34M1380 840v-34"
          fill="none"
          strokeWidth="2"
        />
      </svg>

      {/* 6 · monumental type — the FIELD beat carries the mantra alone */}
      {archetype === 'mantra' ? (
        <div className="exp-beat-plate-mantra">
          {FIELD_LINES.map((line, i) => (
            <span key={line} className={`exp-beat-plate-mantra-line is-${i}`}>
              {line}
            </span>
          ))}
        </div>
      ) : (
        ghost && <span className="exp-beat-plate-ghost">{ghost}</span>
      )}
    </div>
  );
}
