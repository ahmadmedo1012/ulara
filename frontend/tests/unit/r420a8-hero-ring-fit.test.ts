/**
 * r420a8 slice 1 — TeacherAttendanceRing numeral fit (shell sweep).
 *
 * Measured live (@1440 + @390, screenshot-scored before the fix): the
 * centre numeral at the full --fs-mono-xs rung (16px) rendered
 * «83.2٪» ~48px wide against the seat's ~39px clear inner diameter
 * (52px seat; r20 circle, stroke 4, in a 48 viewBox) — the digits
 * crossed the attendance arc on both sides. r420a8 seated it at 0.62×
 * the rung; r438 re-seats it ABSOLUTE (10px): the token drifted
 * 16px→11px and the fraction silently shrank the datum to 6.8px (the
 * atom bench's tinyText register caught it). 10px mono 700 seats the
 * worst datum («100.0٪», ~35px) inside the chord with margin. This pin
 * reads the sheet directly (assets.test.ts convention) so the seat can
 * never quietly rescale again — by fraction or by token drift.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sheet = readFileSync(path.join(root, 'src/styles/teacher/hero-ring.css'), 'utf8');

function block(selector: string): string {
  const start = sheet.indexOf(selector);
  expect(start, selector).toBeGreaterThan(-1);
  const open = sheet.indexOf('{', start);
  const close = sheet.indexOf('}', open);
  return sheet.slice(open + 1, close);
}

describe('teacher hero ring — numeral seats inside the arc', () => {
  it('centre numeral rides its OWN measured rung (the 0.62× fraction rescaled silently when --fs-mono-xs drifted 16→11px — the datum read 6.8px)', () => {
    const num = block('.td-hero-ring-num');
    expect(num).toContain('font-size: 10px');
    expect(num).not.toMatch(/font-size:\s*calc\(var\(--fs-mono-xs\)/);
    expect(num).not.toMatch(/font-size:\s*var\(--fs-mono-xs\)\s*;/);
  });

  it('percent unit seats just under the numeral, absolute', () => {
    expect(block('.td-hero-ring-unit')).toContain('font-size: 9px');
  });

  it('seat geometry the fit was measured against is unchanged', () => {
    expect(block('.td-hero-ring-seat')).toContain('inline-size: 52px');
  });
});
