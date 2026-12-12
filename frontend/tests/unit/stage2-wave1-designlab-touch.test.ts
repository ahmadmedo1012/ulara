import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Wave 1 (visual evolution): the /__design footer link to the Life Lab
 * measured below the 44px touch floor at every width (42×8 at 1440,
 * 44×8 at 360, 28×5 at 1024 — inline link, no hit area). These pins
 * keep the floor in the specimen sheet: the link rides the shared
 * --touch-floor token and sits inline-flex so the hit area grows
 * without moving the glyph paint or the type rung it exhibits.
 */
const cssPath = resolve(__dirname, '../../src/styles/shared/design.css');
const css = readFileSync(cssPath, 'utf8');

describe('stage2 wave1 — design lab footer touch floor', () => {
  it('design.css exists', () => {
    expect(existsSync(cssPath)).toBe(true);
  });

  it('gives the footer link a 44px block floor', () => {
    expect(css).toMatch(/\.r323d-foot a\s*\{[^}]*min-block-size:\s*var\(--touch-floor,\s*44px\)/);
  });

  it('centers the glyph inside the grown hit area (inline-flex, no paint shift)', () => {
    expect(css).toMatch(/\.r323d-foot a\s*\{[^}]*display:\s*inline-flex[^}]*align-items:\s*center/);
  });

  it('does not touch the specimen type rung of the footer itself', () => {
    expect(css).toMatch(/\.r323d-foot\s*\{[^}]*font-size:\s*0\.6875rem/);
  });
});
