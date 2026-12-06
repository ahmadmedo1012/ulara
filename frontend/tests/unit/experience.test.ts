import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { catmullRomSpline, pointsToSvgPath } from '../../src/components/landing/experience/engine/spline';
import { mulberry32 } from '../../src/components/landing/experience/engine/prng';
import { STATIONS, PHASES, ROLE_CHOICES } from '../../src/components/landing/experience/copy';
import { STATION_SEALS, INKED_PANEL_FRAMES, ROSETTES } from '../../src/components/landing/experience/art/generated-art';
import {
  buildFrames,
  buildRosettes,
  buildSeals,
} from '../../src/components/landing/experience/art/engraver';

describe('r397 Ulara Experience — Engine & Procedural Art', () => {
  it('ships exactly 4 phases x 5 stations = 20 RTL-ordered stations', () => {
    expect(PHASES).toEqual(['التأسيس', 'التمكّن', 'التوسّع', 'الإتقان']);
    expect(STATIONS).toHaveLength(20);
    // RTL order: station 0 starts on the right (x=920), station 19 ends on the left (x=80)
    expect(STATIONS[0]!.x).toBeGreaterThan(STATIONS[19]!.x);
  });

  it('generates 20 unique gold-hairline station seals and 5 inked panel frames', () => {
    expect(STATION_SEALS).toHaveLength(20);
    expect(INKED_PANEL_FRAMES).toHaveLength(5);
    const uniqueOuter = new Set(STATION_SEALS.map((s) => s.outer));
    expect(uniqueOuter.size).toBe(20);
  });

  it('the scene art is gold-pinned (any engraver change is a deliberate LEDGER change)', () => {
    const digest = createHash('sha256')
      .update(JSON.stringify([buildSeals(), buildFrames(), buildRosettes()]))
      .digest('hex');
    expect(digest).toBe('2ec4d900221490045d139833242448086db532a7609ff96870a049ee84e81ce0');
  });

  it('engraver.ts rebuilds exactly what generate.mjs bakes (drift pin)', async () => {
    const oracle = (await import(
      join(process.cwd(), '../scripts/art/ink-world/generate.mjs')
    )) as {
      seals: unknown;
      frames: unknown;
      rosettes: unknown;
    };
    expect(buildSeals()).toEqual(oracle.seals);
    expect(buildFrames()).toEqual(oracle.frames);
    expect(buildRosettes()).toEqual(oracle.rosettes);
  });

  it('the shipped registry is the engraver build (no stale bake)', () => {
    expect(STATION_SEALS).toEqual(buildSeals());
    expect(INKED_PANEL_FRAMES).toEqual(buildFrames());
    expect(ROSETTES).toEqual(buildRosettes());
  });

  it('Catmull-Rom spline smooths stroke points and emits valid SVG path', () => {
    const pts = [
      { x: 900, y: 250, pressure: 0.5 },
      { x: 700, y: 200, pressure: 0.8 },
      { x: 500, y: 300, pressure: 0.6 },
    ];
    const smooth = catmullRomSpline(pts, 4);
    expect(smooth.length).toBeGreaterThan(pts.length);
    const d = pointsToSvgPath(pts);
    expect(d.startsWith('M900.0 250.0')).toBe(true);
  });

  it('deterministic PRNG produces reproducible sequence for a given seed', () => {
    const a = mulberry32(397);
    const b = mulberry32(397);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('exposes the 3 role perspectives for Act II', () => {
    expect(ROLE_CHOICES.map((r) => r.id)).toEqual(['student', 'teacher', 'institution']);
  });
});
