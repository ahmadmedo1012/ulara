#!/usr/bin/env node
/**
 * scripts/art/ink-world/generate-errors.mjs — procedural error/empty plates for
 * the Two-Desks figures (B-5/B-6, seed 20261206 — the same seed as
 * generate-characters.mjs).
 *
 * Emits frontend/src/components/illustrations/ink/generated-errors.ts:
 * FOUR error plates (404 student-lost / 403 dean-gate / 500 professor-lamp /
 * maintenance three-at-the-desk) plus the empty-state families (search,
 * community, courses, library, research, notifications, generic) — each a
 * small spec (figures, scene, jitter seed). The InkPlate renderer turns the
 * spec into SVG with the same face/hull formulas as generate-characters.mjs
 * (deterministic, palette-free: colour comes from canon tokens at paint).
 *
 * Deterministic by seed: re-running rebuilds byte-identical output
 * (pinned by frontend/tests/unit/ink-errors.test.ts).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const INK_ERRORS_SEED = 20261206;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'frontend/src/components/illustrations/ink/generated-errors.ts');

/** FaceParams per figure-state — copied from the B-1 bible
 * (components/landing/experience/art/characters.ts), pinned by
 * frontend/tests/unit/ink-errors.test.ts. */
const FACE = {
  'student/lost': { browAngleDeg: -12, browLift: 0.5, eyeOpen: 0.35, mouthCurve: -0.3, cheekHatch: 0.6, headTiltDeg: -6, posture: 0.1, papers: 4, sag: 0, glow: 0, plate: false, thread: 0.2 },
  'student/curious': { browAngleDeg: -4, browLift: 0.6, eyeOpen: 0.75, mouthCurve: 0.1, cheekHatch: 0.4, headTiltDeg: 8, posture: 0.45, papers: 2, sag: 0, glow: 0, plate: false, thread: 0.5 },
  'student/proud': { browAngleDeg: 4, browLift: 0.2, eyeOpen: 0.7, mouthCurve: 0.9, cheekHatch: 0.15, headTiltDeg: 2, posture: 1, papers: 0, sag: 0, glow: 0, plate: false, thread: 1 },
  'professor/searching': { browAngleDeg: -8, browLift: 0.45, eyeOpen: 0.6, mouthCurve: -0.15, cheekHatch: 0.5, headTiltDeg: 3, posture: 0.35, papers: 0, sag: 0.85, glow: 0.35, plate: false, thread: 0 },
  'professor/guiding': { browAngleDeg: 0, browLift: 0.4, eyeOpen: 0.85, mouthCurve: 0.3, cheekHatch: 0.3, headTiltDeg: 2, posture: 0.65, papers: 0, sag: 0.45, glow: 0.7, plate: false, thread: 0 },
  'professor/noticing': { browAngleDeg: -3, browLift: 0.55, eyeOpen: 0.8, mouthCurve: 0.1, cheekHatch: 0.4, headTiltDeg: 4, posture: 0.5, papers: 0, sag: 0.7, glow: 0.5, plate: false, thread: 0 },
  'student/relieved': { browAngleDeg: -2, browLift: 0.3, eyeOpen: 0.55, mouthCurve: 0.6, cheekHatch: 0.2, headTiltDeg: -3, posture: 0.85, papers: 0, sag: 0, glow: 0, plate: false, thread: 0.85 },
  'student/focused': { browAngleDeg: 0, browLift: 0.4, eyeOpen: 1, mouthCurve: 0, cheekHatch: 0.3, headTiltDeg: 0, posture: 0.7, papers: 1, sag: 0, glow: 0, plate: false, thread: 0.7 },
  'dean/calm': { browAngleDeg: 0, browLift: 0.35, eyeOpen: 0.6, mouthCurve: 0.15, cheekHatch: 0.25, headTiltDeg: 0, posture: 1, papers: 0, sag: 0, glow: 0, plate: true, thread: 0 },
  'dean/watchful': { browAngleDeg: -2, browLift: 0.45, eyeOpen: 0.8, mouthCurve: 0, cheekHatch: 0.3, headTiltDeg: 0, posture: 1, papers: 0, sag: 0, glow: 0, plate: true, thread: 0 },
};

const PLATES = [
  { id: 'not-found', label: 'طالبة تائهة بين الأوراق', scene: 'papers', figures: [{ kind: 'student', state: 'lost', x: 200, scale: 1 }], seed: 101 },
  { id: 'forbidden', label: 'عميد يغلق بوابة', scene: 'gate', figures: [{ kind: 'dean', state: 'calm', x: 200, scale: 1 }], seed: 202 },
  { id: 'error-generic', label: 'أستاذ يبحث تحت المصباح', scene: 'lamp', figures: [{ kind: 'professor', state: 'searching', x: 170, scale: 1 }], seed: 303 },
  { id: 'server-waking', label: 'ثلاثة يرتبون المكتب', scene: 'office', figures: [{ kind: 'student', state: 'curious', x: 110, scale: 0.62 }, { kind: 'professor', state: 'guiding', x: 200, scale: 0.68 }, { kind: 'dean', state: 'calm', x: 290, scale: 0.62 }], seed: 404 },
  { id: 'empty-search', label: 'بحث فارغ في مكتبة', scene: 'search', figures: [{ kind: 'student', state: 'curious', x: 125, scale: 0.72 }], seed: 505 },
  { id: 'empty-community', label: 'مجتمع فارغ', scene: 'community', figures: [{ kind: 'student', state: 'curious', x: 125, scale: 0.72 }, { kind: 'student', state: 'relieved', x: 275, scale: 0.66 }], seed: 606 },
  { id: 'empty-courses', label: 'مقرران فارغان', scene: 'courses', figures: [{ kind: 'professor', state: 'searching', x: 145, scale: 0.72 }], seed: 707 },
  { id: 'empty-library', label: 'مكتبة فارغة', scene: 'library', figures: [{ kind: 'student', state: 'curious', x: 275, scale: 0.72 }], seed: 808 },
  { id: 'empty-research', label: 'بحث فارغ', scene: 'research', figures: [{ kind: 'student', state: 'focused', x: 145, scale: 0.72 }], seed: 909 },
  { id: 'empty-notifications', label: 'لا إشعارات', scene: 'bell', figures: [{ kind: 'professor', state: 'noticing', x: 200, scale: 0.72 }], seed: 111 },
  { id: 'empty-generic', label: 'حالة فارغة', scene: 'generic', figures: [{ kind: 'student', state: 'curious', x: 200, scale: 0.66 }], seed: 222 },
];

/** Deterministic dense emitter (bundle diet): the two tables ship as tuple
 * rows — object keys appear once — with typed row mappers rebuilding the
 * exported shapes. Values identical to the B-1 bible; the ink-errors.test
 * generator-determinism + data pins guard the identity. */
const FACE_ROW_KEYS = ['browAngleDeg', 'browLift', 'eyeOpen', 'mouthCurve', 'cheekHatch', 'headTiltDeg', 'posture', 'papers', 'sag', 'glow', 'thread', 'plate'];

export function generateErrors(out = OUT) {
  const faceRows = Object.entries(FACE).map(([name, f]) => {
    const cells = [name, ...FACE_ROW_KEYS.map((k) => f[k])]
      .map((v) => (typeof v === 'string' ? `'${v}'` : String(v)));
    return `  [${cells.join(', ')}],`;
  });
  const plateRows = PLATES.map((p) => {
    const figs = p.figures.map((f) => `[${[`'${f.kind}'`, `'${f.state}'`, f.x, f.scale].join(', ')}]`);
    return `  [${[`'${p.id}'`, `'${p.label}'`, `'${p.scene}'`, `[${figs.join(', ')}]`, p.seed].join(', ')}],`;
  });
  const faceFields = FACE_ROW_KEYS.map((k) => `  readonly ${k}: ${k === 'plate' ? 'boolean' : 'number'};`).join('\n');
  const faceBuild = FACE_ROW_KEYS.map((k, i) => `${k}: r[${i + 1}]`).join(', ');
  const ts = `/* GENERATED BY scripts/art/ink-world/generate-errors.mjs — DO NOT EDIT BY HAND */
export interface InkFigureSpec {
  readonly kind: string;
  readonly state: string;
  readonly x: number;
  readonly scale: number;
}

export interface InkPlateSpec {
  readonly id: string;
  readonly label: string;
  readonly scene: string;
  readonly figures: readonly InkFigureSpec[];
  readonly seed: number;
}

export interface InkFaceParams {
${faceFields}
}

export const INK_ERRORS_SEED = ${INK_ERRORS_SEED};

type FaceRow = readonly [string, number, number, number, number, number, number, number, number, number, number, number, boolean];
type FigRow = readonly [string, string, number, number];
type PlateRow = readonly [string, string, string, readonly FigRow[], number];

const FACE_ROWS: readonly FaceRow[] = [
${faceRows.join('\n')}
];

const PLATE_ROWS: readonly PlateRow[] = [
${plateRows.join('\n')}
];

export const INK_FACES: Readonly<Record<string, InkFaceParams>> = Object.fromEntries(
  FACE_ROWS.map((r) => [r[0], { ${faceBuild} }] as [string, InkFaceParams]),
);

export const INK_PLATES: readonly InkPlateSpec[] = PLATE_ROWS.map(([id, label, scene, figures, seed]) => ({
  id, label, scene, figures: figures.map(([kind, state, x, scale]) => ({ kind, state, x, scale })), seed,
}));
`;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, ts);
  return PLATES.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = generateErrors();
  console.log(`✓ generated ${OUT} (${n} ink plates)`);
}
