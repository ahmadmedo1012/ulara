/**
 * Invite codes — deterministic proof that the DEFAULT per-character
 * draw is node:crypto.randomInt bound to the alphabet length.
 *
 * The default draw in core.ts is module-private, so the wiring is
 * verified by mocking node:crypto BEFORE importing the module and
 * feeding known randomInt results:
 *   · randomInt → 0  → every character is ALPHABET[0]  → '22222222'
 *   · randomInt → 29 → every character is ALPHABET[29] → 'ZZZZZZZZ'
 * The mock also records the bound argument: it must be exactly 30
 * (the alphabet's true length) on every draw — a larger bound would
 * bias or throw, a smaller one would shrink the code space.
 * If the default ever falls back to Math.random (or any other
 * source), the mocked values stop driving the output and these
 * assertions fail.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

let nextInt = 0;
const seenBounds: number[] = [];

vi.mock('node:crypto', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:crypto')>();
  return {
    ...original,
    randomInt: (min: number, max?: number) => {
      // core.ts calls randomInt(ALPHABET.length) — the single-argument
      // form, where the argument is the exclusive max.
      seenBounds.push(max === undefined ? min : max);
      return nextInt;
    },
  };
});

// Imported AFTER the mock registration so core.ts binds the mocked
// randomInt (vitest hoists vi.mock above imports regardless).
const { generateInviteCode } = await import('../../src/modules/invites/core.js');

describe('generateInviteCode default source', () => {
  beforeEach(() => {
    nextInt = 0;
    seenBounds.length = 0;
  });

  it('draws each character from node:crypto.randomInt (0 → all-first-symbol code)', () => {
    expect(generateInviteCode()).toBe('22222222');
    expect(seenBounds).toHaveLength(8);
  });

  it('draws each character from node:crypto.randomInt (29 → all-last-symbol code)', () => {
    nextInt = 29;
    expect(generateInviteCode()).toBe('ZZZZZZZZ');
  });

  it('bounds every draw by the exact alphabet length (30)', () => {
    generateInviteCode();
    expect(seenBounds).toEqual([30, 30, 30, 30, 30, 30, 30, 30]);
  });

  it('keeps the 8-char format under the mocked crypto source', () => {
    nextInt = 5;
    expect(generateInviteCode()).toMatch(/^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{8}$/);
  });
});
