import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chapterCardUrl } from '../../prisma/chapter-card.js';
import { COURSES } from '../../prisma/seed-demo-r330.js';
import { LECTURE_PACKS } from '../../prisma/seed-pilot.js';

const PUBLIC_DIR = fileURLToPath(new URL('../../../frontend/public', import.meta.url));

/** Duration from the movie header (version 0, which these small files use). */
function seconds(file: Buffer): number {
  const at = file.indexOf('mvhd');
  return file.readUInt32BE(at + 20) / file.readUInt32BE(at + 16);
}

const seeded = [
  ...Object.entries(LECTURE_PACKS).map(([code, lectures]) => ({ code, lectures })),
  ...COURSES.map(({ code, lectures }) => ({ code, lectures })),
].flatMap(({ code, lectures }) =>
  lectures.map((lecture, i) => ({ url: chapterCardUrl(code, i), durationSec: lecture.durationSec })),
);

describe('seeded lecture title cards', () => {
  it('covers both demo seeds', () => {
    expect(seeded).toHaveLength(59);
  });

  // A missing file is served as the app's HTML page, so the player can never play it.
  it.each(seeded)('$url is a video as long as its lecture', ({ url, durationSec }) => {
    const path = `${PUBLIC_DIR}${url}`;
    expect(statSync(path).size).toBeLessThan(500 * 1024);
    const file = readFileSync(path);
    expect(file.toString('latin1', 4, 8)).toBe('ftyp');
    expect(seconds(file)).toBeCloseTo(durationSec, 0);
  });
});
