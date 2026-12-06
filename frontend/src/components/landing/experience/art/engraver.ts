/**
 * engraver.ts — the seeded engraved-art builders (r397 bundle diet).
 *
 * The pure generation logic ported from `scripts/art/ink-world/generate.mjs`
 * so the scene art is REBUILT AT MODULE INIT instead of shipping the baked
 * tables (measured: the generated-art family was 2.5 KB gz of table — the
 * builders plus the tiny parameter sets rebuild it byte-identically).
 *
 * Byte-identity law: same seed → same strings as the committed tables that
 * existed before this port (verified in LEDGER r397, pinned by
 * `experience.test.ts`'s frame/seal pins and a byte-equal spot check).
 * The node generator stays the offline oracle; if its maths ever changes,
 * change it HERE first and keep both sides in step (same rule as the
 * characters bible census).
 */

import { mulberry32 } from '../engine/prng';

export { mulberry32 };

const r = (n: number): number => Math.round(n);

/** {n/k} star polygon SVG path centred at (cx, cy). */
export function starPolygonPath(
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
  rotDeg = 0,
): string {
  const step = Math.PI / points;
  const rot = (rotDeg * Math.PI) / 180;
  const cmds: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = rot + i * step - Math.PI / 2;
    cmds.push(`${i === 0 ? 'M' : 'L'}${r(cx + Math.cos(ang) * rad)} ${r(cy + Math.sin(ang) * rad)}`);
  }
  return cmds.join('') + 'Z';
}

/** Regular polygon SVG path. */
export function polygonPath(cx: number, cy: number, sides: number, radius: number, rotDeg = 0): string {
  const rot = (rotDeg * Math.PI) / 180;
  const cmds: string[] = [];
  for (let i = 0; i < sides; i += 1) {
    const ang = rot + (i * 2 * Math.PI) / sides - Math.PI / 2;
    cmds.push(`${i === 0 ? 'M' : 'L'}${r(cx + Math.cos(ang) * radius)} ${r(cy + Math.sin(ang) * radius)}`);
  }
  return cmds.join('') + 'Z';
}

/** Irregular inked comic panel frame (0..w × 0..h space). */
export function inkedFrame(w: number, h: number, seed: number): string {
  const rand = mulberry32(seed);
  const segs = 16;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segs; i += 1) pts.push([r((i / segs) * w), r((rand() - 0.5) * 4.5 + 3)]);
  for (let i = 1; i <= segs; i += 1) pts.push([r(w - 3 + (rand() - 0.5) * 4.5), r((i / segs) * h)]);
  for (let i = segs - 1; i >= 0; i -= 1) pts.push([r((i / segs) * w), r(h - 3 + (rand() - 0.5) * 4.5)]);
  for (let i = segs - 1; i >= 1; i -= 1) pts.push([r(3 + (rand() - 0.5) * 4.5), r((i / segs) * h)]);
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join('') + 'ZMARK-7q';
}

export interface StationSealArt {
  readonly index: number;
  readonly phase: number;
  readonly station: number;
  readonly outer: string;
  readonly inner: string;
  readonly core: string;
}

/** 20 unique gold-hairline seals (4 phases × 5 stations) on a 0..64 viewBox. */
export function buildSeals(): StationSealArt[] {
  const PHASE_SIDES = [4, 6, 8, 12];
  const seals: StationSealArt[] = [];
  for (let phase = 0; phase < 4; phase += 1) {
    const sides = PHASE_SIDES[phase]!;
    for (let st = 0; st < 5; st += 1) {
      const idx = phase * 5 + st;
      const rot = st * 15 + phase * 7.5;
      const outer = polygonPath(32, 32, sides, 26, rot);
      const inner = starPolygonPath(32, 32, sides + (st % 3), 20, 9 + st * 1.1, -rot);
      const core = polygonPath(32, 32, 4 + (st % 2) * 4, 6.5, rot * 0.5);
      seals.push({ index: idx, phase, station: st, outer, inner, core });
    }
  }
  return seals;
}

/** The five comic-panel frames (seeds 101..505, 1000×620 space). */
export function buildFrames(): string[] {
  return [101, 202, 303, 404, 505].map((seed) => inkedFrame(1000, 620, seed));
}

/** Islamic {8/3} & {12/5} rosettes. */
export function buildRosettes(): { star8: string; star12: string; octagramInner: string } {
  return {
    star8: starPolygonPath(100, 100, 8, 92, 44, 0),
    star12: starPolygonPath(100, 100, 12, 92, 48, 15),
    octagramInner: starPolygonPath(100, 100, 8, 60, 26, 22.5),
  };
}

/* ── Character art (generate-characters.mjs port — same seed maths) ──────── */

import {
  DEAN_STATES,
  PROFESSOR_STATES,
  STUDENT_STATES,
  type CharacterState,
  type FaceParams,
} from './characters';

function line(x1: number, y1: number, x2: number, y2: number): string {
  return `M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}`;
}

/** Engraved face strokes on a 256×256 stage around (128,128). */
function facePaths(f: FaceParams, rand: () => number): {
  brows: string;
  eyes: string;
  mouth: string;
  hatch: string;
  tiltDeg: number;
} {
  const cx = 128;
  const by = 96 - f.browLift * 18 + (rand() - 0.5) * 1.6;
  const slant = Math.tan((f.browAngleDeg * Math.PI) / 180) * 54;
  const brows = [
    line(cx - 78, by + slant, cx - 24, by - slant),
    line(cx + 24, by - slant, cx + 78, by + slant),
  ].join('');
  const ry = Math.max(2, 8 * f.eyeOpen);
  const eyes =
    `M${r(cx - 50)} ${r(128 - ry)}a18 ${r(ry)} 0 1 0 ${r(36)} 0a18 ${r(ry)} 0 1 0 ${r(-36)} 0` +
    `M${r(cx + 14)} ${r(128 - ry)}a18 ${r(ry)} 0 1 0 ${r(36)} 0a18 ${r(ry)} 0 1 0 ${r(-36)} 0`;
  const my = 196 + (rand() - 0.5) * 1.6;
  const ctrl = r(my - f.mouthCurve * 22);
  const mouth = `M${r(cx - 30)} ${r(my)}Q${cx} ${ctrl} ${r(cx + 30)} ${r(my)}`;
  const n = Math.floor(f.cheekHatch * 8);
  let hatch = '';
  for (let i = 0; i < n; i += 1) {
    const h = 14 + i * 5 + (rand() - 0.5) * 2;
    hatch += line(cx - 54 - i * 4, 150 + i * 5, cx - 44 - i * 4 - h * 0.4, 150 - h * 0.6 + i * 5);
  }
  return { brows, eyes, mouth, hatch, tiltDeg: f.headTiltDeg };
}

/** A cloak/coat/robe hull in 512×640 stage coordinates. */
function hullPath(kind: string, posture: number): string {
  const lean = (1 - posture) * -26;
  const shoulder = kind === 'dean' ? 138 : kind === 'professor' ? 112 : 126;
  const waist = kind === 'dean' ? 96 : kind === 'professor' ? 78 : 88;
  const skirt = kind === 'dean' ? 168 : kind === 'professor' ? 126 : 142;
  const top = 120;
  const L = (w: number): number => r(256 + w + lean);
  return [
    `M${L(-shoulder)} ${r(top)}`,
    `Q${L(-shoulder - 4)} ${r(220)} ${L(-waist)} ${r(340)}`,
    `Q${L(-(waist + (skirt - waist) * 0.4))} ${r(480)} ${L(-skirt)} ${r(600)}`,
    `L${L(skirt)} ${r(600)}`,
    `Q${L(waist + (skirt - waist) * 0.4)} ${r(480)} ${L(waist)} ${r(340)}`,
    `Q${L(shoulder + 4)} ${r(220)} ${L(shoulder)} ${r(top)}`,
    `Q${L(0)} ${r(top - 56)} ${L(-shoulder)} ${r(top)}Z`,
  ].join('');
}

/** Props: satchel papers / ledger sag / lamp rays / standards plate / ink thread. */
function propPaths(kind: string, s: CharacterState, rand: () => number): string[] {
  const p = s.props;
  const paths: string[] = [];
  for (let i = 0; i < p.paperCount; i += 1) {
    const a = -0.9 + i * 0.45 + (rand() - 0.5) * 0.2;
    const d = 120 + i * 16;
    const px = 176 + Math.cos(a) * d;
    const py = 470 + Math.sin(a) * d * 0.45;
    const sz = 10 + (rand() - 0.5) * 4;
    paths.push(`M${r(px - sz)} ${r(py)}h${r(2 * sz)}v${r(2 * sz)}h${r(-2 * sz)}Z`);
  }
  if (kind === 'professor') {
    const sag = p.ledgerWeight * 22;
    paths.push(`M${r(200)} ${r(452 + sag)}h${r(112)}v${r(-16)}h${r(-112)}Z`);
    const rays = Math.round(p.lampGlow * 6);
    for (let i = 0; i < rays; i += 1) {
      const a = Math.PI * (0.25 + 0.5 * (i / Math.max(1, rays))) + (rand() - 0.5) * 0.1;
      paths.push(line(436, 236, 436 + Math.cos(a) * 40, 236 + Math.sin(a) * 40));
    }
  }
  if (p.standardsPlate) {
    paths.push(`M${r(176)} ${r(560)}h${r(160)}v${r(-120)}h${r(-160)}Z`);
    paths.push(`M${r(196)} ${r(548)}h${r(120)}v${r(-96)}h${r(-120)}Z`);
  }
  if (kind === 'student' && p.threadLength > 0) {
    const pts: string[] = [];
    const count = Math.max(4, Math.round(28 * p.threadLength));
    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      pts.push(`${i === 0 ? 'M' : 'L'}${r(64 + t * 384)} ${r(560 + Math.sin(t * Math.PI * 3) * 34)}`);
    }
    paths.push(pts.join(''));
  }
  return paths;
}

export interface FaceArt {
  readonly brows: string;
  readonly eyes: string;
  readonly mouth: string;
  readonly hatch: string;
  readonly tiltDeg: number;
}

export interface CharacterArt {
  readonly kind: string;
  readonly state: string;
  readonly faceQuadrant: number;
  readonly posture: number;
  readonly face: FaceArt;
  readonly hull: string;
  readonly props: readonly string[];
}

/** 15 states (7 student, 6 professor, 2 dean) rebuilt from the runtime census. */
export function buildCharacterArt(): CharacterArt[] {
  const all: readonly CharacterState[] = [...STUDENT_STATES, ...PROFESSOR_STATES, ...DEAN_STATES];
  return all.map((s, i) => {
    const rand = mulberry32(CHARACTER_ART_SEED + i * 977);
    return {
      kind: s.kind,
      state: s.state,
      faceQuadrant: s.faceQuadrant,
      posture: s.posture,
      face: facePaths(s.face, rand),
      hull: hullPath(s.kind, s.posture),
      props: propPaths(s.kind, s, rand),
    };
  });
}

export const CHARACTER_ART_SEED = 20261206;
