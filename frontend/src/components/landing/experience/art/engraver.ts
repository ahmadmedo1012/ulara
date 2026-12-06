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
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join('') + 'Z';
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
