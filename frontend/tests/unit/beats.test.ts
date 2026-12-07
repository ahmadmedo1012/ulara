/**
 * The 24-beat ledger must be structurally incapable of duplication.
 *
 * Wave 1 shipped three identical plates for beats 8–10 and six for 16–21
 * because art was chosen by chapter *ranges*. These tests pin the invariant
 * that replaced the ranges: one row per beat, unique mode, unique ghost-word,
 * unique composition triple — so a duplicated beat fails here rather than
 * shipping to the gallery.
 */
import { describe, expect, it } from 'vitest';
import { BEAT_ART, BEAT_COUNT, beatArt, validateBeatArt } from '../../src/components/landing/experience/art/beats';
import { STORY_BEATS } from '../../src/components/landing/experience/story';

describe('beat art ledger', () => {
  it('has exactly one row per story beat, in order', () => {
    expect(BEAT_COUNT).toBe(24);
    expect(BEAT_ART.length).toBe(STORY_BEATS.length);
    BEAT_ART.forEach((row, i) => expect(row.index).toBe(i));
  });

  it('reports no collisions at all', () => {
    expect(validateBeatArt()).toEqual([]);
  });

  it('gives every beat a unique mode and a unique ghost-word', () => {
    expect(new Set(BEAT_ART.map((b) => b.mode)).size).toBe(24);
    expect(new Set(BEAT_ART.map((b) => b.ghost)).size).toBe(24);
  });

  it('never repeats an archetype/tone/ghost composition', () => {
    const triples = new Set(BEAT_ART.map((b) => `${b.archetype}/${b.tone}/${b.ghost}`));
    expect(triples.size).toBe(24);
  });

  it('uses the whole canon palette and every layout', () => {
    expect(new Set(BEAT_ART.map((b) => b.tone))).toEqual(new Set(['paper', 'ink', 'crimson', 'gold', 'split']));
    expect(new Set(BEAT_ART.map((b) => b.archetype))).toEqual(
      new Set(['opening', 'threshold', 'desk', 'field', 'thread', 'map', 'plate', 'board', 'door']),
    );
  });

  it('refuses a ledger with a duplicated row', () => {
    const broken = [...BEAT_ART];
    broken[16] = { ...broken[16]!, mode: BEAT_ART[15]!.mode, ghost: BEAT_ART[15]!.ghost };
    expect(validateBeatArt(broken).length).toBeGreaterThan(0);
  });

  it('never returns a row for a beat that does not exist', () => {
    expect(() => beatArt(24)).toThrow(/no art row/);
    expect(() => beatArt(-1)).toThrow(/no art row/);
  });
});
