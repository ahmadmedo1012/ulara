import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Wave 3 (visual evolution): the Life Lab footer back-link measured
 * 82×10 at 1440 and 97×11 at 390 (/__design/life). Same pattern as
 * V1-1 (design page) and V2-1 (settings): an inline text link with
 * no hit area. These pins keep the 44px floor in the lab sheet.
 * (Measured 2026-12-12, built preview.)
 */
const cssPath = resolve(__dirname, '../../src/styles/life/life-lab.css');
const css = readFileSync(cssPath, 'utf8');

describe('stage2 wave3 — life lab footer touch floor', () => {
  it('life-lab.css exists', () => {
    expect(existsSync(cssPath)).toBe(true);
  });

  it('gives the footer link a 44px block floor', () => {
    expect(css).toMatch(/\.ll-foot a\s*\{[^}]*min-block-size:\s*var\(--touch-floor,\s*44px\)/);
  });

  it('centers the glyph inline-flex without moving paint', () => {
    expect(css).toMatch(/\.ll-foot a\s*\{[^}]*display:\s*inline-flex[^}]*align-items:\s*center/);
  });

  it('keeps the royal link colour seat', () => {
    expect(css).toMatch(/\.ll-foot a\s*\{[^}]*color:\s*var\(--w-royal\)/);
  });
});
