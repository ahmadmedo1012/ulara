import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// The Android lecture acceptance fixture pins the video it serves. Redrawing
// the video without moving the pin only shows up in a manual emulator run.
const root = path.resolve(__dirname, '../../..');

describe('lecture acceptance media pin', () => {
  it('matches the committed video', () => {
    const fixture = readFileSync(
      path.join(root, 'apps/mobile/scripts/lecture-acceptance/android/fixture.cjs'),
      'utf8',
    );
    const file = /^const FILE = '([^']+)';$/m.exec(fixture)?.[1];
    const pin = /^const HASH = '([a-f0-9]{64})';$/m.exec(fixture)?.[1];
    expect(file).toBeDefined();
    const actual = createHash('sha256').update(readFileSync(path.join(root, file!))).digest('hex');
    expect(pin).toBe(actual);
  });
});
