/**
 * Temp passwords (bulk import) — deterministic proof that the DEFAULT
 * per-character draw is node:crypto.randomInt bound to the alphabet
 * length. A temp password gates a real student account until first
 * login and is printed on a registrar's sheet; the previous
 * Math.random default made the sequence predictable from observed
 * outputs. Mirrors tests/modules/invites-crypto-default.test.ts.
 *
 * The default draw is module-private, so the wiring is verified by
 * mocking node:crypto BEFORE importing the module:
 *   · randomInt → 0  → every char is ALPHABET[0]  → 'aaaaaaaaaaaa'
 *   · randomInt → 55 → every char is ALPHABET[55] → '999999999999'
 * The mock records the bound: it must be exactly 56 (the alphabet's
 * true length) on all 12 draws. The injected-rng seam keeps the
 * legacy deterministic path (bulk-import.test.ts).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

let nextInt = 0;
const seenBounds: number[] = [];

vi.mock('node:crypto', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:crypto')>();
  return {
    ...original,
    randomInt: (min: number, max?: number) => {
      // bulk-import.ts calls randomInt(ALPHABET.length) — single-arg
      // form, where the argument is the exclusive max.
      seenBounds.push(max === undefined ? min : max);
      return nextInt;
    },
  };
});

// Imported AFTER the mock registration so bulk-import.ts binds the
// mocked randomInt (vitest hoists vi.mock above imports regardless).
const { generateTempPassword } = await import('../../src/lib/bulk-import.js');

describe('generateTempPassword default source', () => {
  beforeEach(() => {
    nextInt = 0;
    seenBounds.length = 0;
  });

  it('draws each character from node:crypto.randomInt (0 → all-first-symbol password)', () => {
    expect(generateTempPassword()).toBe('aaaaaaaaaaaa');
    expect(seenBounds).toHaveLength(12);
  });

  it('draws each character from node:crypto.randomInt (55 → all-last-symbol password)', () => {
    nextInt = 55;
    expect(generateTempPassword()).toBe('999999999999');
  });

  it('bounds every draw by the exact alphabet length (56)', () => {
    generateTempPassword();
    expect(seenBounds).toEqual(Array(12).fill(56));
  });

  it('keeps the 12-char format under the mocked crypto source', () => {
    nextInt = 7;
    expect(generateTempPassword()).toMatch(
      /^[abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789]{12}$/,
    );
  });

  it('still honours the injected-rng seam byte-for-byte', () => {
    const makeSeq = () => {
      let i = 0;
      return () => (i = (i + 1) % 7) / 7;
    };
    expect(generateTempPassword(makeSeq())).toBe(generateTempPassword(makeSeq()));
    // The seam never touches the crypto draw.
    expect(seenBounds).toEqual([]);
  });
});
