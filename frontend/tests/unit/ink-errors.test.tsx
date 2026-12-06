import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InkPlate } from '../../src/components/illustrations/ink/InkPlate';
import { INK_ERRORS_SEED, INK_FACES, INK_PLATES } from '../../src/components/illustrations/ink/generated-errors';

const GENERATOR = resolve(process.cwd(), '../scripts/art/ink-world/generate-errors.mjs');

describe('ink plates — procedural error/empty art (seed 20261206)', () => {
  it('ships the four error plates + the empty families with Arabic labels', () => {
    expect(INK_ERRORS_SEED).toBe(20261206);
    expect(INK_PLATES.map((p) => p.id)).toEqual([
      'not-found',
      'forbidden',
      'error-generic',
      'server-waking',
      'empty-search',
      'empty-community',
      'empty-courses',
      'empty-library',
      'empty-research',
      'empty-notifications',
      'empty-generic',
    ]);
    for (const plate of INK_PLATES) {
      expect(plate.label.length).toBeGreaterThan(0);
      expect(plate.figures.length).toBeGreaterThan(0);
      for (const fig of plate.figures) {
        const key = `${fig.kind}/${fig.state}` as keyof typeof INK_FACES;
        expect(INK_FACES[key]).toBeDefined();
        expect(fig.scale).toBeGreaterThan(0);
      }
    }
    expect(INK_PLATES.find((p) => p.id === 'not-found')!.figures[0]).toMatchObject({ kind: 'student', state: 'lost' });
    expect(INK_PLATES.find((p) => p.id === 'forbidden')!.figures[0]).toMatchObject({ kind: 'dean', state: 'calm' });
    expect(INK_PLATES.find((p) => p.id === 'error-generic')!.figures[0]).toMatchObject({ kind: 'professor', state: 'searching' });
    expect(INK_PLATES.find((p) => p.id === 'server-waking')!.figures.map((f) => f.kind)).toEqual(['student', 'professor', 'dean']);
  });

  it('rebuilds byte-identical output (generator determinism)', () => {
    const out = resolve(process.cwd(), 'src/components/illustrations/ink/generated-errors.ts');
    const before = createHash('sha256').update(readFileSync(out)).digest('hex');
    execFileSync('node', [GENERATOR], { stdio: 'pipe' });
    const after = createHash('sha256').update(readFileSync(out)).digest('hex');
    expect(after).toBe(before);
  });

  it('renders decorative SVG with the fixed CLS-safe ratio by default', () => {
    const { container } = render(<InkPlate plate="not-found" />);
    const host = container.querySelector('.ink-plate');
    expect(host?.getAttribute('aria-hidden')).toBe('true');
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 400 260');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.querySelector('.ink-seal')).not.toBeNull();
  });

  it('carries the two resinous bronze plants on the gold seat (B-5)', () => {
    for (const plate of ['not-found', 'forbidden', 'error-generic', 'server-waking']) {
      const { container, unmount } = render(<InkPlate plate={plate} />);
      const fronds = container.querySelectorAll('.ink-frond');
      expect(fronds.length, `${plate} fronds`).toBe(2);
      expect(container.querySelector('.ink-seal')).not.toBeNull();
      unmount();
    }
  });

  it('labels the plate when a title is given', () => {
    const { container } = render(<InkPlate plate="forbidden" title="عميد يغلق بوابة" />);
    const host = container.querySelector('.ink-plate');
    expect(host?.getAttribute('role')).toBe('img');
    expect(host?.getAttribute('aria-label')).toBe('عميد يغلق بوابة');
  });
});
