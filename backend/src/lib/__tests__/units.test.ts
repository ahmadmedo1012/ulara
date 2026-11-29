import { describe, expect, it } from 'vitest';
import { msToSeconds, pctToFraction, toIsoDate } from '../units.js';

describe('pctToFraction', () => {
  it('maps 0..100 to 0..1', () => {
    expect(pctToFraction(0)).toBe(0);
    expect(pctToFraction(50)).toBe(0.5);
    expect(pctToFraction(100)).toBe(1);
    expect(pctToFraction(33.333)).toBe(0.3333);
  });
  it('clamps and keeps null for missing data', () => {
    expect(pctToFraction(150)).toBe(1);
    expect(pctToFraction(-5)).toBe(0);
    expect(pctToFraction(null)).toBeNull();
    expect(pctToFraction(undefined)).toBeNull();
    expect(pctToFraction(Number.NaN)).toBeNull();
  });
});

describe('msToSeconds', () => {
  it('rounds to whole seconds', () => {
    expect(msToSeconds(0)).toBe(0);
    expect(msToSeconds(1499)).toBe(1);
    expect(msToSeconds(1500)).toBe(2);
    expect(msToSeconds(65000)).toBe(65);
  });
  it('null for missing or invalid', () => {
    expect(msToSeconds(null)).toBeNull();
    expect(msToSeconds(-1)).toBeNull();
    expect(msToSeconds(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('toIsoDate', () => {
  it('normalizes Date, string and epoch to ISO UTC', () => {
    expect(toIsoDate(new Date('2026-11-29T12:00:00Z'))).toBe('2026-11-29T12:00:00.000Z');
    expect(toIsoDate('2026-11-29T14:00:00+02:00')).toBe('2026-11-29T12:00:00.000Z');
    expect(toIsoDate(0)).toBe('1970-01-01T00:00:00.000Z');
  });
  it('null for empty or invalid', () => {
    expect(toIsoDate(null)).toBeNull();
    expect(toIsoDate('')).toBeNull();
    expect(toIsoDate('not a date')).toBeNull();
  });
});
