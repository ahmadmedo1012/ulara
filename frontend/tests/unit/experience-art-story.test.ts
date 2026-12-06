import { describe, expect, it } from 'vitest';
import { STATES_BY_KIND } from '../../src/components/landing/experience/art/characters';
import { RESOLUTION, STORY_BEATS, STORY_COUNT } from '../../src/components/landing/experience/story';

const HARDSHIPS = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'T1', 'T2', 'T3', 'D1'] as const;

describe('story — Two Desks narrative contract', () => {
  it('ships 24 beats across Acts 0..V in the brief distribution', () => {
    expect(STORY_COUNT).toBe(24);
    expect(STORY_BEATS).toHaveLength(24);
    const per = [0, 1, 2, 3, 4, 5].map((a) => STORY_BEATS.filter((b) => b.act === a).length);
    expect(per).toEqual([2, 6, 3, 5, 6, 2]);
  });

  it('reads right-to-left: indexes ascend and acts never go backwards', () => {
    STORY_BEATS.forEach((b, i) => expect(b.index).toBe(i));
    for (let i = 1; i < STORY_BEATS.length; i += 1) {
      expect(STORY_BEATS[i]!.act).toBeGreaterThanOrEqual(STORY_BEATS[i - 1]!.act);
    }
  });

  it('Act II rotates the three roles in order', () => {
    expect(STORY_BEATS.filter((b) => b.act === 2).map((b) => b.role)).toEqual([
      'student',
      'teacher',
      'institution',
    ]);
  });

  it('every hardship H1..D1 appears and resolves to a beat carrying its feature', () => {
    // T3 shares the Flipped Chapters beat with H4 — the same recorded lesson
    for (const id of HARDSHIPS) {
      if (id !== 'T3') expect(STORY_BEATS.some((b) => b.hardship === id), `hardship ${id}`).toBe(true);
      const at = RESOLUTION[id];
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(STORY_BEATS.length);
    }
    expect(RESOLUTION.T3).toBe(RESOLUTION.H4);
    for (const id of HARDSHIPS) {
      if (id === 'T3') continue;
      const beat = STORY_BEATS[RESOLUTION[id]];
      expect(beat!.feature, `resolution of ${id} carries a feature`).not.toBe('');
    }
  });

  it('every beat resolves to a real character state (bible congruence)', () => {
    for (const beat of STORY_BEATS) {
      const states = STATES_BY_KIND[beat.character];
      expect(states.some((s) => s.state === beat.state), `${beat.character}/${beat.state}`).toBe(true);
    }
  });

  it('copy law: no exclamation, no mixed numerals, no empty alt', () => {
    const arabicIndic = /[٠-٩]/;
    for (const beat of STORY_BEATS) {
      const texts = [beat.title, beat.caption, beat.speech, beat.alt];
      for (const t of texts) {
        expect(t).not.toContain('!');
        expect(t).not.toContain('!');
        expect(t, `no mixed numerals in: ${t}`).not.toMatch(arabicIndic);
      }
      expect(beat.alt.trim().length).toBeGreaterThan(0);
      expect(beat.speech.trim().length).toBeGreaterThan(0);
    }
  });

  it('demo beats are exactly the Act III + Act IV eleven', () => {
    const demos = STORY_BEATS.filter((b) => b.demo);
    expect(demos).toHaveLength(11);
    expect(demos.every((b) => b.act === 3 || b.act === 4)).toBe(true);
  });
});
