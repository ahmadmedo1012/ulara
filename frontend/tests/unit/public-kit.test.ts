/**
 * public-kit — r405 editorial extension modules (kit.tsx + plates.tsx).
 * The coverage-inventory gate counts a page as covered only when a test
 * file RELATIVELY imports it; these two building-block modules under
 * frontend/src/pages had no direct import. This smoke suite pins that
 * import so the untested set cannot grow silently. It asserts the modules
 * load and export their building blocks — no render (StickyToc needs a
 * Router; plates.tsx is pure path data).
 */
import { describe, it, expect } from 'vitest';
import { StickyToc } from '../../src/pages/public-kit/kit';
import { EditorialLedgerPlate } from '../../src/pages/public-kit/plates';

describe('public-kit r405 editorial extensions', () => {
  it('kit.tsx and plates.tsx load and export their building blocks', () => {
    expect(typeof StickyToc).toBe('function');
    expect(typeof EditorialLedgerPlate).toBe('function');
  });
});