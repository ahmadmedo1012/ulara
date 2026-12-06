import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/components/landing/experience/engine/characters';
import {
  DEAN_STATES,
  LINE_WEIGHTS,
  PROFESSOR_STATES,
  POSTURE_ARC,
  STUDENT_STATES,
  interpolateFace,
  stateFor,
} from '../../src/components/landing/experience/art/characters';
import { CHARACTER_ART } from '../../src/components/landing/experience/art/generated-characters';

const GENERATOR = resolve(process.cwd(), '../scripts/art/ink-world/generate.mjs');

function hashFile(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

describe('character bible — census congruence with ember-A', () => {
  it('keeps the engine atlas quadrants: student 0, professor 2, dean 3', () => {
    expect(CHARACTERS.student.faceQuadrant).toBe(0);
    expect(CHARACTERS.professor.faceQuadrant).toBe(2);
    expect(CHARACTERS.dean.faceQuadrant).toBe(3);
  });

  it('every bible state carries the census quadrant of its kind', () => {
    for (const s of STUDENT_STATES) expect(s.faceQuadrant).toBe(CHARACTERS.student.faceQuadrant);
    for (const s of PROFESSOR_STATES) expect(s.faceQuadrant).toBe(CHARACTERS.professor.faceQuadrant);
    for (const s of DEAN_STATES) expect(s.faceQuadrant).toBe(CHARACTERS.dean.faceQuadrant);
  });

  it('ships the full state grid: 7 student, 6 professor, 2 dean', () => {
    expect(STUDENT_STATES.map((s) => s.state)).toEqual([
      'lost',
      'overwhelmed',
      'anxious',
      'curious',
      'focused',
      'relieved',
      'proud',
    ]);
    expect(PROFESSOR_STATES.map((s) => s.state)).toEqual([
      'weary',
      'searching',
      'noticing',
      'guiding',
      'lighter',
      'satisfied',
    ]);
    expect(DEAN_STATES.map((s) => s.state)).toEqual(['calm', 'watchful']);
  });

  it('carries the three-width line system and the posture arc', () => {
    expect(LINE_WEIGHTS).toEqual([1, 2, 3]);
    expect(POSTURE_ARC.map((p) => p.name)).toEqual(['مثقلة', 'باحثة', 'منتصبة']);
    expect(POSTURE_ARC[POSTURE_ARC.length - 1]!.posture).toBe(1);
  });

  it('interpolates expressions instead of swapping them (endpoints are exact)', () => {
    const a = stateFor('student', 'lost').face;
    const b = stateFor('student', 'proud').face;
    expect(interpolateFace(a, b, 0)).toEqual(a);
    expect(interpolateFace(a, b, 1)).toEqual(b);
    const mid = interpolateFace(a, b, 0.5);
    expect(mid.mouthCurve).toBeCloseTo((a.mouthCurve + b.mouthCurve) / 2);
    expect(mid.eyeOpen).toBeCloseTo((a.eyeOpen + b.eyeOpen) / 2);
  });
});

describe('procedural engraved art — generated characters', () => {
  it('emits one record per bible state with valid path data', () => {
    expect(CHARACTER_ART).toHaveLength(STUDENT_STATES.length + PROFESSOR_STATES.length + DEAN_STATES.length);
    for (const record of CHARACTER_ART) {
      expect(record.face.brows.startsWith('M')).toBe(true);
      expect(record.face.eyes.startsWith('M')).toBe(true);
      expect(record.face.mouth.startsWith('M')).toBe(true);
      expect(record.hull.startsWith('M')).toBe(true);
      expect(Number.isFinite(record.face.tiltDeg)).toBe(true);
      expect(record.posture).toBeGreaterThanOrEqual(0);
      expect(record.posture).toBeLessThanOrEqual(1);
    }
  });

  it('keeps props on their owners: papers on the student, ledger on the professor, plate on the dean', () => {
    const proud = CHARACTER_ART.find((a) => a.kind === 'student' && a.state === 'proud')!;
    expect(proud.props).toHaveLength(1); // only the ink thread
    const lost = CHARACTER_ART.find((a) => a.kind === 'student' && a.state === 'lost')!;
    expect(lost.props.length).toBeGreaterThan(proud.props.length); // escaping papers
    const satisfied = CHARACTER_ART.find((a) => a.kind === 'professor' && a.state === 'satisfied')!;
    expect(satisfied.props.length).toBeGreaterThan(1); // ledger + lamp rays
    const calm = CHARACTER_ART.find((a) => a.kind === 'dean' && a.state === 'calm')!;
    expect(calm.props).toHaveLength(2); // standards plate, outer + inner
  });

  it('is reproducible by seed: regenerating yields byte-identical output', () => {
    const out = join(
      process.cwd(),
      'src/components/landing/experience/art/generated-characters.ts',
    );
    const before = hashFile(out);
    execFileSync(process.execPath, [GENERATOR], { cwd: resolve(process.cwd(), '..') });
    expect(hashFile(out)).toBe(before);
  });
});

describe('character art — runtime engraver diet pins', () => {
  it('the shipped art is gold-pinned (any engraver change is a deliberate LEDGER change)', () => {
    const digest = createHash('sha256').update(JSON.stringify(CHARACTER_ART)).digest('hex');
    expect(digest).toBe(GOLDEN_CHARACTER_ART_SHA256);
  });

  it('engraver.ts rebuilds exactly what generate-characters.mjs bakes (drift pin)', async () => {
    const oracle = (await import(resolve(process.cwd(), '../scripts/art/ink-world/generate-characters.mjs'))) as {
      buildRecords: () => unknown;
    };
    expect(CHARACTER_ART).toEqual(oracle.buildRecords());
  });

  it('the shipped registry is the engraver build (no stale bake)', async () => {
    const { buildCharacterArt } = await import('../../src/components/landing/experience/art/engraver');
    expect(CHARACTER_ART).toEqual(buildCharacterArt());
  });
});

const GOLDEN_CHARACTER_ART_SHA256 = 'b6e3d64748b94224b134687ab449d8af052b110a258d366a51aa37f344a07c1a';
