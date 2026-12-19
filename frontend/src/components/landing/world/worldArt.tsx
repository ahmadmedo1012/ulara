/**
 * worldArt.tsx — ULARA's original flat-shape art system (lane 2).
 *
 * Every piece is drawn here from scratch: bold flat shapes (arcs, blobs,
 * circles, rounded rectangles, folded ribbons, dot grids) in the
 * decorative `--w-shape-*` palette with ink details. No reference
 * artwork is traced or copied — only the SYSTEM (flat shapes, warm
 * canvas, scale discipline) was studied. All pieces are aria-hidden
 * decorations: they never carry information and never sit under text
 * at a density that hurts reading.
 */
import type { ReactNode } from 'react';

/* ── primitives ─────────────────────────────────────────────── */


/** A grid of ink dots — the "registration" texture of the system. */
export function ArtDots({ w = 7, h = 5, gap = 14, fill = 'var(--w-ink)', opacity = 0.22 }: { w?: number; h?: number; gap?: number; fill?: string; opacity?: number }) {
  const dots: ReactNode[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      dots.push(<circle key={`${x}-${y}`} cx={x * gap + 3} cy={y * gap + 3} r={1.8} fill={fill} />);
    }
  }
  return (
    <svg width={(w - 1) * gap + 6} height={(h - 1) * gap + 6} viewBox={`0 0 ${(w - 1) * gap + 6} ${(h - 1) * gap + 6}`} fill="none" aria-hidden="true" style={{ opacity }}>
      {dots}
    </svg>
  );
}

/** The sun-arc — the system's signature: a bold quarter disc. */
export function ArtArc({ size = 120, fill = 'var(--w-shape-sun)' }: { size?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <path d="M100 0 A100 100 0 0 0 0 100 L100 100 Z" fill={fill} />
      <circle cx="76" cy="24" r="7" fill="var(--w-shape-ink)" opacity="0.9" />
    </svg>
  );
}

/** An organic blob — the soft counterweight to the arc. */
export function ArtBlob({ w = 150, h = 120, fill = 'var(--w-shape-peach)' }: { w?: number; h?: number; fill?: string }) {
  return (
    <svg width={w} height={h} viewBox="0 0 150 120" fill="none" aria-hidden="true">
      <path
        d="M31 27c14-18 47-25 70-13 22 11 35 40 30 64-5 23-28 40-53 39-26-1-51-19-56-45-3-16 0-32 9-45Z"
        fill={fill}
      />
    </svg>
  );
}

/** A folded ribbon — the "path/journey" motif. `pathLength` is
 *  normalized to 100 so CSS can draw it in with dash tokens. */
export function ArtRibbon({ w = 200, h = 60, fill = 'var(--w-shape-mint)' }: { w?: number; h?: number; fill?: string }) {
  return (
    <svg width={w} height={h} viewBox="0 0 200 60" fill="none" aria-hidden="true">
      <path d="M4 46c30 0 30-32 60-32s30 32 60 32 30-32 60-32" stroke={fill} strokeWidth="10" strokeLinecap="round" fill="none" pathLength={100} data-life-draw="ribbon" />
      <circle cx="184" cy="14" r="9" fill="var(--w-shape-ink)" />
    </svg>
  );
}

/** Stacked rounded plates — the "layers of the system" motif. */
export function ArtStack({ fill1 = 'var(--w-shape-lilac)', fill2 = 'var(--w-shape-sky)' }: { fill1?: string; fill2?: string }) {
  return (
    <svg width="140" height="120" viewBox="0 0 140 120" fill="none" aria-hidden="true">
      <rect x="10" y="64" width="120" height="34" rx="12" fill={fill1} />
      <rect x="22" y="38" width="96" height="34" rx="12" fill={fill2} />
      <rect x="34" y="12" width="72" height="34" rx="12" fill="var(--w-shape-sun)" />
      <circle cx="102" cy="29" r="5" fill="var(--w-shape-ink)" />
    </svg>
  );
}

/* ── compositions ───────────────────────────────────────────── */

/** The hero composition: arc + blob + dots + ribbon, arranged to sit
 *  beside the statement (never behind it at reading density).
 *
 *  LIFE ROUND: the composition is now THREE depth layers
 *  (`data-life-depth` far/mid/near) with distinct drift phases and
 *  speeds, plus pointer-parallax seats read from `--par-x`/`--par-y`
 *  set on the hero (fine pointers only). Static base = the finished
 *  composition; motion is additive, gated, and RM-safe. */
export function HeroArt({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <svg viewBox="0 0 520 460" width="100%" fill="none" aria-hidden="true" style={{ overflow: 'visible' }}>
        {/* ── far layer: the ground disc + the dotted orbit (slowest drift) */}
        <g data-life-depth="far">
          <circle cx="270" cy="218" r="182" fill="var(--w-shape-mint)" opacity="0.55" />
          <circle cx="270" cy="218" r="150" stroke="var(--w-ink)" strokeWidth="2.5" opacity="0.5" fill="none" strokeDasharray="1 10" strokeLinecap="round" />
        </g>
        {/* ── mid layer: the sun arc + the journey ribbon + study notes */}
        <g data-life-depth="mid">
          <path d="M392 60 A150 150 0 0 0 242 210 L392 210 Z" fill="var(--w-shape-sun)" />
          <path d="M120 150c34 0 34-38 68-38s34 38 68 38 34-38 68-38" stroke="var(--w-shape-lilac)" strokeWidth="14" strokeLinecap="round" fill="none" pathLength={100} data-life-draw="ribbon" />
          <circle cx="424" cy="112" r="12" fill="var(--w-shape-ink)" />
          <circle cx="96" cy="210" r="18" fill="var(--w-shape-sky)" />
          <circle cx="66" cy="248" r="10" fill="var(--w-shape-sun)" />
        </g>
        {/* ── near layer: the peach page, the pen, the dot grid */}
        <g data-life-depth="near">
          <path d="M158 286c18-24 62-33 92-17 29 15 47 53 40 85-6 30-37 53-70 52-34-2-66-25-72-59-4-21 0-45 10-61Z" fill="var(--w-shape-peach)" />
          <rect x="330" y="318" width="56" height="12" rx="6" fill="var(--w-shape-ink)" transform="rotate(-24 330 318)" />
          <circle cx="382" cy="304" r="7" fill="var(--w-shape-ink)" />
          {Array.from({ length: 4 }).map((_, y) =>
            Array.from({ length: 5 }).map((_, x) => (
              <circle key={`${x}-${y}`} cx={408 + x * 16} cy={318 + y * 16} r="2.2" fill="var(--w-ink)" opacity="0.35" />
            )),
          )}
        </g>
      </svg>
    </div>
  );
}

/** Pillar spot art — three variants, one grammar. */
export function PillarArt({ kind }: { kind: 0 | 1 | 2 }) {
  if (kind === 0) {
    return (
      <svg viewBox="0 0 160 120" width="160" height="120" fill="none" aria-hidden="true">
        <rect x="14" y="30" width="86" height="62" rx="14" fill="var(--w-shape-lilac)" />
        <rect x="26" y="16" width="86" height="62" rx="14" fill="var(--w-shape-sky)" />
        <path d="M40 40h44M40 54h58M40 68h30" stroke="var(--w-shape-ink)" strokeWidth="5" strokeLinecap="round" />
        <circle cx="138" cy="90" r="14" fill="var(--w-shape-sun)" />
      </svg>
    );
  }
  if (kind === 1) {
    return (
      <svg viewBox="0 0 160 120" width="160" height="120" fill="none" aria-hidden="true">
        <path d="M18 96c28 0 28-56 56-56s28 56 56 56" stroke="var(--w-shape-mint)" strokeWidth="14" strokeLinecap="round" fill="none" />
        <rect x="52" y="18" width="40" height="40" rx="12" fill="var(--w-shape-peach)" />
        <circle cx="130" cy="34" r="8" fill="var(--w-shape-ink)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 120" width="160" height="120" fill="none" aria-hidden="true">
      <circle cx="80" cy="58" r="44" fill="var(--w-shape-sun)" />
      <path d="M62 44v28M74 36v36M86 48v24M98 40v32" stroke="var(--w-shape-ink)" strokeWidth="6" strokeLinecap="round" />
      <rect x="14" y="92" width="132" height="10" rx="5" fill="var(--w-shape-lilac)" />
    </svg>
  );
}

/** Small chip-sized seal for the closing CTA. */
export function SealArt({ size = 92 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 92 92" fill="none" aria-hidden="true">
      <circle cx="46" cy="46" r="42" fill="var(--w-shape-sun)" />
      <circle cx="46" cy="46" r="32" fill="none" stroke="var(--w-shape-ink)" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
      <path d="M32 48l9 9 19-22" stroke="var(--w-shape-ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

/** Section-boundary ornament — r450: the canon register. The r422 plate
 *  (pastel arch, disc, rotated slab) was the last pastel-shape cluster
 *  on the page and clashed with the sharp world canon; the seam now
 *  carries ONE hairline rule with index ticks and a single amber
 *  square — quiet, meaningful (it marks the chapter seam), and the
 *  same geometry at every boundary. (aria-hidden; sits at band seams.) */
export function SeamArt({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 460 150" width="460" height="150" fill="none" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      {/* the register rule crossing the seam */}
      <path d="M0 132 H460" stroke="var(--w-ink)" strokeWidth="1.5" opacity="0.28" />
      {/* index ticks rising from the rule */}
      <path d="M36 132 V 98" stroke="var(--w-ink)" strokeWidth="1.5" opacity="0.5" />
      <path d="M68 132 V 82" stroke="var(--w-ink)" strokeWidth="1.5" opacity="0.5" />
      <path d="M100 132 V 66" stroke="var(--w-ink)" strokeWidth="1.5" opacity="0.5" />
      {/* the one accent: a sharp amber square seated on the rule */}
      <rect x="142" y="110" width="22" height="22" fill="var(--w-amber)" />
      {/* the ink slab echoing it */}
      <rect x="184" y="122" width="10" height="10" fill="var(--w-ink)" opacity="0.6" />
      {/* registration dots along the rule */}
      {Array.from({ length: 8 }).map((_, i) => (
        <circle key={i} cx={224 + i * 14} cy="132" r="2.2" fill="var(--w-ink)" opacity="0.45" />
      ))}
      <circle cx="372" cy="132" r="4" fill="var(--w-ink)" opacity="0.7" />
    </svg>
  );
}

/** The principles poster — r450: the ledger sheet. Replaces the r422
 *  pastel composition (arch, peach disc, lilac sheet, orbit ring) with
 *  a paper ledger in the canon: one hairline frame, sharp corners, an
 *  ink head band, four ruled rows with an index square each (the first
 *  row amber — the accent), and a closing rule with date marks. It is
 *  the four principles drawn as the document they are. Decorative. */
export function PostArt() {
  return (
    <svg viewBox="0 0 320 340" width="100%" fill="none" aria-hidden="true" className="w2-post-art">
      {/* the offset twin sheet behind — quiet depth, no shadow */}
      <path d="M42 46 H 270 V 318" stroke="var(--w-ink)" strokeWidth="1.5" opacity="0.22" />
      {/* the ledger sheet: paper, one hairline frame, sharp corners */}
      <rect x="54" y="34" width="228" height="272" fill="var(--w-paper)" stroke="var(--w-ink)" strokeWidth="1.5" />
      {/* the head band in ink with the amber square mark */}
      <rect x="54" y="34" width="228" height="40" fill="var(--w-ink)" />
      <rect x="70" y="48" width="12" height="12" fill="var(--w-amber)" />
      <rect x="94" y="49" width="96" height="3" fill="var(--w-paper)" opacity="0.85" />
      <rect x="94" y="57" width="56" height="2.5" fill="var(--w-paper)" opacity="0.5" />
      {/* four ledger rows — the four principles */}
      {[0, 1, 2, 3].map((i) => {
        const y = 98 + i * 46;
        return (
          <g key={i}>
            {i > 0 && <path d={`M54 ${y - 10} H 282`} stroke="var(--w-ink)" strokeWidth="1" opacity="0.16" />}
            {i === 0
              ? <rect x="70" y={y} width="16" height="16" fill="var(--w-amber)" />
              : <rect x="70" y={y} width="16" height="16" stroke="var(--w-ink)" strokeWidth="1.5" opacity="0.6" />}
            <rect x="98" y={y + 1} width={i === 0 ? 128 : 108} height="4" fill="var(--w-ink)" opacity={i === 0 ? 0.9 : 0.72} />
            <rect x="98" y={y + 10} width={i === 0 ? 72 : 60} height="3" fill="var(--w-ink)" opacity="0.3" />
          </g>
        );
      })}
      {/* foot: closing rule, date marks and the seal block */}
      <path d="M54 282 H 282" stroke="var(--w-ink)" strokeWidth="1.5" opacity="0.4" />
      {Array.from({ length: 5 }).map((_, i) => (
        <circle key={i} cx={72 + i * 12} cy="293" r="2" fill="var(--w-ink)" opacity="0.45" />
      ))}
      <rect x="248" y="287" width="18" height="12" fill="var(--w-ink)" opacity="0.85" />
      {/* the margin tab on the sheet's edge */}
      <rect x="30" y="62" width="6" height="54" fill="var(--w-ink)" opacity="0.45" />
    </svg>
  );
}
