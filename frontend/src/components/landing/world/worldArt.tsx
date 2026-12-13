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

/** Section-boundary ornament — r422 W1: poster scale. The old cluster
 *  (240×90) read as clip-art confetti; the seam is now ONE composed
 *  plate: a big arch, an overlapping disc, a rotated slab and the dot
 *  registration, joined by a thin ink rule — the system's shapes at
 *  the size they were drawn for. (aria-hidden; sits at band seams.) */
export function SeamArt({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 460 150" width="460" height="150" fill="none" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      {/* the arch: the system's signature quarter-disc, ink-edged */}
      <path d="M96 150 A96 96 0 0 0 0 54 L0 150 Z" fill="var(--w-shape-sun)" />
      <path d="M96 150 A96 96 0 0 0 0 54" stroke="var(--w-shape-ink)" strokeWidth="2.5" fill="none" opacity="0.35" />
      {/* the overlapping disc, warm peach */}
      <circle cx="150" cy="52" r="54" fill="var(--w-shape-peach)" opacity="0.92" />
      <circle cx="150" cy="52" r="54" stroke="var(--w-shape-ink)" strokeWidth="2" opacity="0.14" fill="none" />
      {/* the slab: a rounded plate crossing the seam, sky */}
      <rect x="228" y="18" width="132" height="66" rx="22" fill="var(--w-shape-sky)" transform="rotate(-10 228 18)" />
      <circle cx="345" cy="30" r="7" fill="var(--w-shape-ink)" opacity="0.85" />
      {/* the mint bead + the ink rule that ties the plate together */}
      <circle cx="404" cy="96" r="20" fill="var(--w-shape-mint)" />
      <path d="M118 128 H 400" stroke="var(--w-shape-ink)" strokeWidth="2" opacity="0.3" strokeLinecap="round" />
      {/* the registration dots */}
      {Array.from({ length: 8 }).map((_, i) => (
        <circle key={i} cx={372 + (i % 4) * 14} cy={118 + Math.floor(i / 4) * 12} r="2.4" fill="var(--w-ink)" opacity="0.4" />
      ))}
      <circle cx="86" cy="132" r="5" fill="var(--w-shape-ink)" opacity="0.8" />
    </svg>
  );
}

/** The principles poster — r422 W1: replaces the 140px stacked-bars
 *  clip-art with a poster-scale composition in the shape palette:
 *  arch over disc, a folded study sheet, the orbit ring and the dot
 *  field — overlapping, shadowed, quiet. Decorative only. */
export function PostArt() {
  return (
    <svg viewBox="0 0 320 340" width="100%" fill="none" aria-hidden="true" className="w2-post-art">
      {/* far: the orbit ring */}
      <circle cx="164" cy="150" r="118" stroke="var(--w-ink)" strokeWidth="2" opacity="0.35" fill="none" strokeDasharray="2 12" strokeLinecap="round" />
      {/* the arch: amber quarter-disc anchoring the composition */}
      <path d="M232 216 A104 104 0 0 0 128 112 L128 216 Z" fill="var(--w-shape-sun)" />
      <circle cx="206" cy="140" r="8" fill="var(--w-shape-ink)" opacity="0.9" />
      {/* the disc: peach, overlapping the arch's foot */}
      <circle cx="110" cy="230" r="58" fill="var(--w-shape-peach)" opacity="0.92" />
      <circle cx="110" cy="230" r="58" stroke="var(--w-shape-ink)" strokeWidth="2" opacity="0.12" fill="none" />
      {/* the folded study sheet: lilac plate with ruled lines */}
      <g transform="rotate(-8 196 262)">
        <rect x="150" y="222" width="118" height="88" rx="16" fill="var(--w-shape-lilac)" />
        <path d="M168 248h82M168 264h64M168 280h74" stroke="var(--w-shape-ink)" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
      </g>
      {/* the bead + the dot field */}
      <circle cx="286" cy="106" r="14" fill="var(--w-shape-sky)" />
      {Array.from({ length: 12 }).map((_, i) => (
        <circle key={i} cx={34 + (i % 4) * 15} cy={54 + Math.floor(i / 4) * 15} r="2.6" fill="var(--w-ink)" opacity="0.4" />
      ))}
      {/* the mint bead closing the orbit */}
      <circle cx="56" cy="300" r="18" fill="var(--w-shape-mint)" />
      <circle cx="56" cy="300" r="18" stroke="var(--w-shape-ink)" strokeWidth="2" opacity="0.15" fill="none" />
    </svg>
  );
}
