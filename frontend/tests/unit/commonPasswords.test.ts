/**
 * Unit test — `isCommonPassword` (frontend/src/lib/commonPasswords.ts).
 * L6 security + L3 i18n: this is the FE mirror of the backend password
 * policy, so the contract (case-insensitive EXACT match, no trimming) is
 * pinned here. A drift between the two copies was the r165f defect (client
 * passes a fake check, server rejects with no field) — this test locks the
 * predicate so a future edit cannot silently diverge.
 * Skills: test-driven-development, verification-before-completion.
 */
import { describe, expect, it } from 'vitest';
import { isCommonPassword } from '../../src/lib/commonPasswords';

describe('isCommonPassword', () => {
  it('rejects the canonical zero-entropy passwords', () => {
    expect(isCommonPassword('password')).toBe(true);
    expect(isCommonPassword('12345678')).toBe(true);
    expect(isCommonPassword('qwerty')).toBe(true);
    expect(isCommonPassword('letmein')).toBe(true);
  });

  it('matches case-insensitively (exact, not fuzzy)', () => {
    expect(isCommonPassword('Password')).toBe(true);
    expect(isCommonPassword('PASSWORD123')).toBe(true);
    expect(isCommonPassword('p@ssw0rd')).toBe(true);
  });

  it('accepts a password that is not on the list', () => {
    expect(isCommonPassword('Zulfa!42-tashkeel')).toBe(false);
    expect(isCommonPassword('correct-horse-battery-staple')).toBe(false);
    expect(isCommonPassword('x7#qLm9vR2')).toBe(false);
  });

  it('a near-miss is NOT caught — exact match only, no substring', () => {
    expect(isCommonPassword('passwords')).toBe(false);
    expect(isCommonPassword('password1')).toBe(true); // on the list
    expect(isCommonPassword('password12')).toBe(true); // on the list
    expect(isCommonPassword('password12345')).toBe(false); // not on the list
  });

  it('no trimming — surrounding whitespace breaks the exact match', () => {
    expect(isCommonPassword(' password')).toBe(false);
    expect(isCommonPassword('password ')).toBe(false);
  });

  it('empty string is not common', () => {
    expect(isCommonPassword('')).toBe(false);
  });
});