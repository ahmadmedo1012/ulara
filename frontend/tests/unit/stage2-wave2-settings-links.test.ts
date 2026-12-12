import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Wave 2 (visual evolution): the two prose links in the /settings
 * «بياناتي» note measured 63×19 and 91×19 at 1440 (desktop too) —
 * the 44px touch floor for .set-note a / .inst-crumb a lived inside
 * a max-width:767px media query. These pins keep the floor
 * unconditional (measured 2026-12-12, STUDENT+TEACHER, 1440+390).
 */
const cssPath = resolve(__dirname, '../../src/styles/shared/r359-grammar.css');
const css = readFileSync(cssPath, 'utf8');

describe('stage2 wave2 — settings prose link touch floor', () => {
  it('grammar sheet exists', () => {
    expect(existsSync(cssPath)).toBe(true);
  });

  it('keeps the floor outside any max-width media query', () => {
    const rule = css.match(/\.set-note a, \.inst-crumb a\s*\{[^}]*\}/);
    expect(rule).not.toBeNull();
    expect(rule![0]).toContain('min-block-size: var(--touch-floor, 44px)');
    expect(rule![0]).toContain('min-inline-size: var(--touch-floor, 44px)');
    // The rule must not be the old phone-only copy.
    expect(css).not.toMatch(/@media \(max-width: 767px\) \{\s*\.set-note a/);
  });

  it('centers glyphs inline-flex so prose rhythm is unchanged', () => {
    expect(css).toMatch(/\.set-note a, \.inst-crumb a\s*\{[^}]*display:\s*inline-flex[^}]*align-items:\s*center[^}]*vertical-align:\s*middle/);
  });
});
