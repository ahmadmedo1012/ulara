#!/usr/bin/env node
/**
 * scripts/art/ink-world/generate-characters.mjs — procedural engraved art for
 * the three Two-Desks figures (parametric faces, hulls, props, ink thread).
 *
 * Deterministic by seed: the same seed always rebuilds byte-identical output.
 * The face census (kind → state → FaceParams) is re-declared here so the
 * generator stays dependency-free; the runtime copy lives in
 * frontend/src/components/landing/experience/art/characters.ts and both sides
 * are pinned together by frontend/tests/unit/experience-art-characters.test.ts.
 *
 * Output: frontend/src/components/landing/experience/art/generated-characters.ts
 * (path data + numbers only — colour is left to the canon tokens at paint time)
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CHARACTER_ART_SEED = 20261206;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'frontend/src/components/landing/experience/art/generated-characters.ts');

const r = (n) => Math.round(n);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* The bible table (mirrors art/characters.ts — pinned by the unit test). */
const FACE = {
  student: {
    faceQuadrant: 0,
    states: {
      lost: { browAngleDeg: -12, browLift: 0.5, eyeOpen: 0.35, mouthCurve: -0.3, cheekHatch: 0.6, headTiltDeg: -6, posture: 0.1, papers: 4, sag: 0, glow: 0, plate: false, thread: 0.2 },
      overwhelmed: { browAngleDeg: -18, browLift: 0.3, eyeOpen: 0.2, mouthCurve: -0.5, cheekHatch: 0.8, headTiltDeg: -9, posture: 0.05, papers: 5, sag: 0, glow: 0, plate: false, thread: 0.1 },
      anxious: { browAngleDeg: -15, browLift: 0.8, eyeOpen: 0.9, mouthCurve: -0.2, cheekHatch: 0.5, headTiltDeg: 5, posture: 0.2, papers: 3, sag: 0, glow: 0, plate: false, thread: 0.35 },
      curious: { browAngleDeg: -4, browLift: 0.6, eyeOpen: 0.75, mouthCurve: 0.1, cheekHatch: 0.4, headTiltDeg: 8, posture: 0.45, papers: 2, sag: 0, glow: 0, plate: false, thread: 0.5 },
      focused: { browAngleDeg: 0, browLift: 0.4, eyeOpen: 1, mouthCurve: 0, cheekHatch: 0.3, headTiltDeg: 0, posture: 0.7, papers: 1, sag: 0, glow: 0, plate: false, thread: 0.7 },
      relieved: { browAngleDeg: -2, browLift: 0.3, eyeOpen: 0.55, mouthCurve: 0.6, cheekHatch: 0.2, headTiltDeg: -3, posture: 0.85, papers: 0, sag: 0, glow: 0, plate: false, thread: 0.85 },
      proud: { browAngleDeg: 4, browLift: 0.2, eyeOpen: 0.7, mouthCurve: 0.9, cheekHatch: 0.15, headTiltDeg: 2, posture: 1, papers: 0, sag: 0, glow: 0, plate: false, thread: 1 },
    },
  },
  professor: {
    faceQuadrant: 2,
    states: {
      weary: { browAngleDeg: -10, browLift: 0.2, eyeOpen: 0.3, mouthCurve: -0.4, cheekHatch: 0.7, headTiltDeg: -5, posture: 0.2, papers: 0, sag: 1, glow: 0.2, plate: false, thread: 0 },
      searching: { browAngleDeg: -8, browLift: 0.45, eyeOpen: 0.6, mouthCurve: -0.15, cheekHatch: 0.5, headTiltDeg: 3, posture: 0.35, papers: 0, sag: 0.85, glow: 0.35, plate: false, thread: 0 },
      noticing: { browAngleDeg: -3, browLift: 0.55, eyeOpen: 0.8, mouthCurve: 0.1, cheekHatch: 0.4, headTiltDeg: 4, posture: 0.5, papers: 0, sag: 0.7, glow: 0.5, plate: false, thread: 0 },
      guiding: { browAngleDeg: 0, browLift: 0.4, eyeOpen: 0.85, mouthCurve: 0.3, cheekHatch: 0.3, headTiltDeg: 2, posture: 0.65, papers: 0, sag: 0.45, glow: 0.7, plate: false, thread: 0 },
      lighter: { browAngleDeg: 2, browLift: 0.3, eyeOpen: 0.75, mouthCurve: 0.55, cheekHatch: 0.2, headTiltDeg: -2, posture: 0.8, papers: 0, sag: 0.25, glow: 0.9, plate: false, thread: 0 },
      satisfied: { browAngleDeg: 3, browLift: 0.25, eyeOpen: 0.65, mouthCurve: 0.75, cheekHatch: 0.15, headTiltDeg: 0, posture: 0.9, papers: 0, sag: 0.1, glow: 1, plate: false, thread: 0 },
    },
  },
  dean: {
    faceQuadrant: 3,
    states: {
      calm: { browAngleDeg: 0, browLift: 0.35, eyeOpen: 0.6, mouthCurve: 0.15, cheekHatch: 0.25, headTiltDeg: 0, posture: 1, papers: 0, sag: 0, glow: 0, plate: true, thread: 0 },
      watchful: { browAngleDeg: -2, browLift: 0.45, eyeOpen: 0.8, mouthCurve: 0, cheekHatch: 0.3, headTiltDeg: 0, posture: 1, papers: 0, sag: 0, glow: 0, plate: true, thread: 0 },
    },
  },
};

function line(x1, y1, x2, y2) {
  return `M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}`;
}

/** Engraved face strokes on a 256×256 stage around (128,128). */
function facePaths(f, rand) {
  const cx = 128;
  const by = 96 - f.browLift * 18 + (rand() - 0.5) * 1.6;
  const slant = Math.tan((f.browAngleDeg * Math.PI) / 180) * 54;
  const brows = [
    line(cx - 78, by + slant, cx - 24, by - slant),
    line(cx + 24, by - slant, cx + 78, by + slant),
  ].join('');
  const ry = Math.max(2, 8 * f.eyeOpen);
  const eyes = `M${r(cx - 50)} ${r(128 - ry)}a18 ${r(ry)} 0 1 0 ${r(36)} 0a18 ${r(ry)} 0 1 0 ${r(-36)} 0` +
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

/** A cloak/coat/robe hull in 512×640 stage coordinates: shoulders, waist, skirt. */
function hullPath(kind, posture, rand) {
  const lean = (1 - posture) * -26; // slumped figures lean rightward (RTL reading)
  const shoulder = kind === 'dean' ? 138 : kind === 'professor' ? 112 : 126;
  const waist = kind === 'dean' ? 96 : kind === 'professor' ? 78 : 88;
  const skirt = kind === 'dean' ? 168 : kind === 'professor' ? 126 : 142;
  const top = 120;
  const j = () => (rand() - 0.5) * 3;
  const L = (w, b) => r(256 + w + lean + (b ? j() : 0));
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
function propPaths(kind, f, rand) {
  const paths = [];
  // student — escaping papers around the satchel (deterministic ring)
  for (let i = 0; i < f.papers; i += 1) {
    const a = -0.9 + i * 0.45 + (rand() - 0.5) * 0.2;
    const d = 120 + i * 16;
    const px = 176 + Math.cos(a) * d;
    const py = 470 + Math.sin(a) * d * 0.45;
    const s = 10 + (rand() - 0.5) * 4;
    paths.push(`M${r(px - s)} ${r(py)}h${r(2 * s)}v${r(2 * s)}h${r(-2 * s)}Z`);
  }
  // professor — ledger with sag + lamp rays
  if (kind === 'professor') {
    const sag = f.sag * 22;
    paths.push(`M${r(200)} ${r(452 + sag)}h${r(112)}v${r(-16)}h${r(-112)}Z`);
    const rays = Math.round(f.glow * 6);
    for (let i = 0; i < rays; i += 1) {
      const a = (Math.PI * (0.25 + 0.5 * (i / Math.max(1, rays)))) + (rand() - 0.5) * 0.1;
      paths.push(line(436, 236, 436 + Math.cos(a) * 40, 236 + Math.sin(a) * 40));
    }
  }
  // dean — framed standards plate
  if (f.plate) {
    paths.push(`M${r(176)} ${r(560)}h${r(160)}v${r(-120)}h${r(-160)}Z`);
    paths.push(`M${r(196)} ${r(548)}h${r(120)}v${r(-96)}h${r(-120)}Z`);
  }
  // student — ink thread: a sine recording the path (becomes the Act III map)
  if (kind === 'student' && f.thread > 0) {
    const pts = [];
    const count = Math.max(4, Math.round(28 * f.thread));
    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      pts.push(`${i === 0 ? 'M' : 'L'}${r(64 + t * 384)} ${r(560 + Math.sin(t * Math.PI * 3) * 34)}`);
    }
    paths.push(pts.join(''));
  }
  return paths;
}

export function buildRecords() {
  const records = [];
  for (const [kind, spec] of Object.entries(FACE)) {
    for (const [name, f] of Object.entries(spec.states)) {
      const rand = mulberry32(CHARACTER_ART_SEED + records.length * 977);
      const face = facePaths(f, rand);
      records.push({
        kind,
        state: name,
        faceQuadrant: spec.faceQuadrant,
        posture: f.posture,
        face,
        hull: hullPath(kind, f.posture, rand),
        props: propPaths(kind, f, rand),
      });
    }
  }
  return records;
}

export function generateCharacters(out = OUT) {
  const records = buildRecords();
  const ts = `/* GENERATED BY scripts/art/ink-world/generate-characters.mjs — DO NOT EDIT BY HAND */
/**
 * Character-art registry rebuilt at module init from the seeded builders in
 * engraver.ts (r397 bundle diet: was a baked table of ~10.6 KB of shipped
 * path data; same seed → same strings — byte-identical, pinned by the golden
 * art hash and the generator-equality pin in
 * \`experience-art-characters.test.ts\`).
 */
import { buildCharacterArt, type CharacterArt, type FaceArt } from './engraver';

export type { CharacterArt, FaceArt };
export { CHARACTER_ART_SEED } from './engraver';

export const CHARACTER_ART: readonly CharacterArt[] = buildCharacterArt();
`;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, ts);
  return records.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = generateCharacters();
  console.log(`✓ generated ${OUT} (${n} character states)`);
}
