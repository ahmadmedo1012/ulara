/**
 * Backend unit test — `backend/src/lib/org-unit-types.ts` (qwen4 audit
 * 2026-12: one of the four zero-direct-import modules).
 *
 * The vocabulary is the controlled list org-units.service.ts validates
 * against; the mirror lists decide which unit types legacy-copy into
 * the Faculty/Department tables. All pure — pinned here directly.
 */
import { describe, expect, it } from 'vitest';
import {
  DEPARTMENT_MIRROR_TYPES,
  FACULTY_MIRROR_TYPES,
  ORG_UNIT_TYPES,
  isOrgUnitType,
} from '../../src/lib/org-unit-types';

describe('ORG_UNIT_TYPES (the controlled vocabulary)', () => {
  it('carries the 18 types DATA-MODEL.md §2 lists', () => {
    expect(ORG_UNIT_TYPES).toHaveLength(18);
    expect(ORG_UNIT_TYPES).toContain('FACULTY');
    expect(ORG_UNIT_TYPES).toContain('SCIENTIFIC_DEPARTMENT');
    expect(ORG_UNIT_TYPES).toContain('RESEARCH_CENTER');
    expect(ORG_UNIT_TYPES).toContain('GENERAL_ADMINISTRATION');
    expect(ORG_UNIT_TYPES).toContain('OTHER');
  });

  it('has no duplicates (a duplicated type would double-count mirrors)', () => {
    expect(new Set(ORG_UNIT_TYPES).size).toBe(ORG_UNIT_TYPES.length);
  });
});

describe('isOrgUnitType', () => {
  it('accepts every vocabulary member', () => {
    for (const t of ORG_UNIT_TYPES) expect(isOrgUnitType(t)).toBe(true);
  });

  it('rejects unknown, empty, and case-shifted strings', () => {
    // Stored as a plain string column — validation is exact-match only.
    expect(isOrgUnitType('FACULTYX')).toBe(false);
    expect(isOrgUnitType('')).toBe(false);
    expect(isOrgUnitType('faculty')).toBe(false); // lowercase is NOT accepted
    expect(isOrgUnitType('FACULTY ')).toBe(false); // no implicit trim
  });
});

describe('mirror lists (legacy Faculty/Department copy)', () => {
  it('FACULTY mirrors to the legacy Faculty table only', () => {
    expect(FACULTY_MIRROR_TYPES).toEqual(['FACULTY']);
  });

  it('SCIENTIFIC_DEPARTMENT mirrors to the legacy Department table only', () => {
    expect(DEPARTMENT_MIRROR_TYPES).toEqual(['SCIENTIFIC_DEPARTMENT']);
  });

  it('every mirror type is a vocabulary member (never a stray string)', () => {
    for (const t of [...FACULTY_MIRROR_TYPES, ...DEPARTMENT_MIRROR_TYPES]) {
      expect(isOrgUnitType(t)).toBe(true);
    }
  });

  it('the two mirror lists do not overlap', () => {
    expect(FACULTY_MIRROR_TYPES.some((t) => DEPARTMENT_MIRROR_TYPES.includes(t))).toBe(false);
  });
});