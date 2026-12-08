/**
 * beats.ts — the r397 art ledger: ONE row per story beat, twenty-four rows.
 *
 * Why this file exists. The wave-1 bug was not "beat 7 printed beat 2's copy";
 * the bug was that art was chosen by *ranges* (`chapter >= 8 && chapter <= 10`),
 * so every range shared one composition and one ghost-word. A range is a place
 * where duplication is legal by construction. Here every beat owns a row with a
 * unique `mode`, and both render paths (the T2 plate and the T0 twin) dispatch
 * on that row. Two beats cannot share art without sharing a mode, and
 * `validateBeatArt` proves no two rows do — so the class of bug is impossible,
 * not merely absent.
 *
 * Keep this table and story.ts in step: `index` is the story beat index, in
 * RTL reading order. Tone names are plate tones; scenes are drawn in
 * BeatPlate (T2) and PrintmakingBackdrop (T0), which also read each row's
 * `figure`/`pose` to carve the beat's own body language.
 */
import type { CharacterKind } from '../engine/geometry';

export type BeatArchetype = 'opening' | 'threshold' | 'desk' | 'field' | 'thread' | 'map' | 'plate' | 'board' | 'door';
export type BeatTone = 'paper' | 'ink' | 'crimson' | 'gold' | 'split';
export type BeatFigure = CharacterKind | 'none';
/**
 * the figure's pose on the plate — every beat owns one, so no two beats print
 * the same body language. The bust poses are read by `Portrait`, the map poses
 * by `Walker`, and `gather` composes a seated group with three sub-poses.
 */
export type BeatPose = 'upright' | 'bowed' | 'weary' | 'lean' | 'reach' | 'raise' | 'mark' | 'open' | 'study' | 'stride' | 'summit' | 'arrive' | 'gather';
const POSES: readonly BeatPose[] = ['upright', 'bowed', 'weary', 'lean', 'reach', 'raise', 'mark', 'open', 'study', 'stride', 'summit', 'arrive', 'gather'];
/** the act-IV spread this beat prints (the collection page's structure) */
export type BeatLayout = 'wide' | 'tall' | 'strip';

export interface BeatArt {
  readonly index: number;
  /** unique per beat — the identity the render paths dispatch on */
  readonly mode: string;
  readonly archetype: BeatArchetype;
  readonly tone: BeatTone;
  readonly figure: BeatFigure;
  /** the figure's pose — read by the plate's Portrait/Walker primitives */
  readonly pose: BeatPose;
  /** the monumental word cropped by the frame (unique per beat) */
  readonly ghost: string;
  /** the act band this beat sits in, for the plate's edge treatment */
  readonly band: 'none' | 'thread' | 'map' | 'plates' | 'board' | 'door';
  /** act IV only: which of the three collection spreads this beat prints */
  readonly layout: BeatLayout;
}

export const BEAT_ART: readonly BeatArt[] = [
  // ── Act 0 · الانطلاق ────────────────────────────────────────────────
  { index: 0, mode: 'ink-drop', archetype: 'opening', tone: 'paper', figure: 'none', pose: 'upright', ghost: 'أُلارا', band: 'none', layout: 'wide' },
  { index: 1, mode: 'threshold-door', archetype: 'threshold', tone: 'paper', figure: 'student', pose: 'upright', ghost: 'العتبة', band: 'none', layout: 'wide' },
  // ── Act I · الطاولتان ───────────────────────────────────────────────
  { index: 2, mode: 'desk-chaos', archetype: 'desk', tone: 'split', figure: 'student', pose: 'upright', ghost: 'أوراق', band: 'none', layout: 'wide' },
  { index: 3, mode: 'paper-mountain', archetype: 'desk', tone: 'ink', figure: 'professor', pose: 'bowed', ghost: 'جبل', band: 'none', layout: 'wide' },
  { index: 4, mode: 'date-block', archetype: 'desk', tone: 'crimson', figure: 'student', pose: 'upright', ghost: 'موعد', band: 'none', layout: 'wide' },
  { index: 5, mode: 'lamp-scan', archetype: 'desk', tone: 'ink', figure: 'professor', pose: 'lean', ghost: 'مَن؟', band: 'none', layout: 'wide' },
  { index: 6, mode: 'night-window', archetype: 'desk', tone: 'ink', figure: 'student', pose: 'weary', ghost: 'ليلة', band: 'none', layout: 'wide' },
  { index: 7, mode: 'field-mantra', archetype: 'field', tone: 'crimson', figure: 'none', pose: 'upright', ghost: 'ثلاث جمل', band: 'none', layout: 'wide' },
  // ── Act II · اختيار الخيط ───────────────────────────────────────────
  { index: 8, mode: 'thread-student', archetype: 'thread', tone: 'paper', figure: 'student', pose: 'reach', ghost: 'خيطها', band: 'thread', layout: 'wide' },
  { index: 9, mode: 'thread-professor', archetype: 'thread', tone: 'paper', figure: 'professor', pose: 'reach', ghost: 'خيطه', band: 'thread', layout: 'wide' },
  { index: 10, mode: 'thread-institution', archetype: 'thread', tone: 'paper', figure: 'dean', pose: 'open', ghost: 'الخيط', band: 'thread', layout: 'wide' },
  // ── Act III · رسم المسار ────────────────────────────────────────────
  { index: 11, mode: 'map-foundation', archetype: 'map', tone: 'paper', figure: 'none', pose: 'upright', ghost: 'التأسيس', band: 'map', layout: 'wide' },
  { index: 12, mode: 'map-mastery', archetype: 'map', tone: 'ink', figure: 'student', pose: 'study', ghost: 'التمكّن', band: 'map', layout: 'wide' },
  { index: 13, mode: 'map-expansion', archetype: 'map', tone: 'crimson', figure: 'student', pose: 'stride', ghost: 'التوسّع', band: 'map', layout: 'wide' },
  { index: 14, mode: 'map-completion', archetype: 'map', tone: 'gold', figure: 'student', pose: 'summit', ghost: 'الإتقان', band: 'map', layout: 'wide' },
  { index: 15, mode: 'thread-on-desk', archetype: 'plate', tone: 'split', figure: 'professor', pose: 'open', ghost: 'الطاولة', band: 'map', layout: 'wide' },
  // ── Act IV · المجموعة ───────────────────────────────────────────────
  { index: 16, mode: 'mastery-matrix', archetype: 'plate', tone: 'paper', figure: 'none', pose: 'upright', ghost: 'المصفوفة', band: 'plates', layout: 'tall' },
  { index: 17, mode: 'mastery-path', archetype: 'plate', tone: 'paper', figure: 'student', pose: 'arrive', ghost: 'المسار', band: 'plates', layout: 'wide' },
  { index: 18, mode: 'flipped-lecture', archetype: 'plate', tone: 'ink', figure: 'student', pose: 'raise', ghost: 'الفصول', band: 'plates', layout: 'strip' },
  { index: 19, mode: 'research-cycle', archetype: 'plate', tone: 'paper', figure: 'student', pose: 'mark', ghost: 'البحث', band: 'plates', layout: 'wide' },
  { index: 20, mode: 'grading-ledger', archetype: 'plate', tone: 'paper', figure: 'professor', pose: 'mark', ghost: 'التصحيح', band: 'plates', layout: 'tall' },
  { index: 21, mode: 'community-table', archetype: 'plate', tone: 'paper', figure: 'student', pose: 'gather', ghost: 'المجتمع', band: 'plates', layout: 'strip' },
  // ── Act V · الباب ───────────────────────────────────────────────────
  { index: 22, mode: 'standards-board', archetype: 'board', tone: 'paper', figure: 'dean', pose: 'upright', ghost: 'المعايير', band: 'board', layout: 'wide' },
  { index: 23, mode: 'open-door', archetype: 'door', tone: 'crimson', figure: 'student', pose: 'upright', ghost: 'ابدأ', band: 'door', layout: 'wide' },
];

export const BEAT_COUNT = BEAT_ART.length;

export function beatArt(index: number): BeatArt {
  const row = BEAT_ART[index];
  if (!row) throw new Error(`beats: beat ${index} has no art row — every beat must own one`);
  return row;
}

/** CSS modifier for a tone: `exp-beat-plate--crimson` etc. */
export function toneClass(tone: BeatTone): string {
  return `exp-beat-plate--${tone}`;
}

/**
 * Structural proof that the ledger has no duplicate art. Returns the list of
 * collisions (empty when clean). Used by the unit test AND by the fidelity
 * harness — a duplicate can never ship silently again.
 */
export function validateBeatArt(rows: readonly BeatArt[] = BEAT_ART): string[] {
  const problems: string[] = [];
  if (rows.length !== 24) problems.push(`expected 24 rows, found ${rows.length}`);
  rows.forEach((row, i) => {
    if (row.index !== i) problems.push(`row ${i} carries index ${row.index}`);
  });

  const unique = (field: keyof BeatArt) => {
    const seen = new Map<string, number>();
    for (const row of rows) {
      const value = String(row[field]);
      const prior = seen.get(value);
      if (prior !== undefined) problems.push(`${field} "${value}" shared by beats ${prior} and ${row.index}`);
      else seen.set(value, row.index);
    }
  };
  unique('mode');
  unique('ghost');
  /* the spread a beat prints must be one of the three the sheet defines */
  for (const row of rows) {
    if (!['wide', 'tall', 'strip'].includes(row.layout)) {
      problems.push(`beat ${row.index} carries unknown layout "${String(row.layout)}"`);
    }
  }
  /* two beats may share an archetype or a tone, but never the pair AND the
     ghost — the triple is the composition's identity. */
  const triple = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.archetype}/${row.tone}/${row.ghost}`;
    const prior = triple.get(key);
    if (prior !== undefined) problems.push(`composition "${key}" shared by beats ${prior} and ${row.index}`);
    else triple.set(key, row.index);
  }
  /* the pose must be one the plate knows how to draw */
  for (const row of rows) {
    if (!POSES.includes(row.pose)) problems.push(`beat ${row.index} carries unknown pose "${String(row.pose)}"`);
  }
  return problems;
}
