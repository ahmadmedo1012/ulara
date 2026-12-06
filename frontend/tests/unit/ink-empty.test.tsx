/**
 * r397 B-6 — the empty-state ink plates («تعلّم فارغ»، «مقررات فارغة»،
 * «نتائج فارغة»): procedural SVG on the fixed seed 20261206.
 *
 * Pins: the seed, seeded determinism (two renders, one markup), the
 * CLS-safe 400:260 well, decorative-by-default / role=img on title,
 * tokens-only art (no raw hex, no rasters), and the dead-seat retirement
 * — the r389 mascot leaves the empty seat, podium-scene.webp leaves the
 * three SheetEmpty seats.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  EmptyLearningPlate,
  EMPTY_LEARNING_SEED,
} from '../../src/components/illustrations/ink/empty-learning';
import {
  EmptyCoursesPlate,
  EMPTY_COURSES_SEED,
} from '../../src/components/illustrations/ink/empty-courses';
import {
  EmptyResultsPlate,
  EMPTY_RESULTS_SEED,
} from '../../src/components/illustrations/ink/empty-results';
import { EmptyState } from '../../src/components/primitives/States';
import { SheetEmpty } from '../../src/components/patterns/Sheet';

const PLATES: [string, (props: { title?: string }) => JSX.Element][] = [
  ['empty-learning', EmptyLearningPlate],
  ['empty-courses', EmptyCoursesPlate],
  ['empty-results', EmptyResultsPlate],
];

const src = (rel: string) =>
  readFileSync(resolve(process.cwd(), 'src', rel), 'utf8');

describe('ink empty plates — seeded engraved art (seed 20261206)', () => {
  it('ships three plates on the fixed seed 20261206', () => {
    expect([
      EMPTY_LEARNING_SEED,
      EMPTY_COURSES_SEED,
      EMPTY_RESULTS_SEED,
    ]).toEqual([20261206, 20261206, 20261206]);
  });

  it('renders decorative, CLS-safe 400:260 SVG by default', () => {
    for (const [name, Plate] of PLATES) {
      const { container, unmount } = render(<Plate />);
      const host = container.querySelector('.ink-plate');
      expect(host?.getAttribute('aria-hidden'), name).toBe('true');
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('viewBox'), name).toBe('0 0 400 260');
      expect(svg?.getAttribute('aria-hidden'), name).toBe('true');
      unmount();
    }
  });

  it('labels the plate when a title is given (role=img, Arabic name)', () => {
    const { container } = render(<EmptyLearningPlate title="تعلّم فارغ" />);
    const host = container.querySelector('.ink-plate');
    expect(host?.getAttribute('role')).toBe('img');
    expect(host?.getAttribute('aria-label')).toBe('تعلّم فارغ');
  });

  it('is seeded-stable: two renders produce identical markup', () => {
    for (const [name, Plate] of PLATES) {
      const first = render(<Plate />).container.innerHTML;
      const second = render(<Plate />).container.innerHTML;
      expect(first, name).toBe(second);
    }
  });

  it('tokens only — no raw hex, no rgb(), no raster images', () => {
    for (const f of [
      'components/illustrations/ink/empty-learning.tsx',
      'components/illustrations/ink/empty-courses.tsx',
      'components/illustrations/ink/empty-results.tsx',
      'components/illustrations/ink/ink-plate.css',
    ]) {
      const text = src(f);
      expect(text, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(text, f).not.toMatch(/rgb\(/);
      expect(text.toLowerCase(), f).not.toMatch(/\.(webp|png|jpe?g)\b|<image\b/);
    }
  });

  it('retires the r389 mascot from the generic empty seat', () => {
    const { container } = render(
      <EmptyState illustration="empty-list" title="none" />,
    );
    expect(
      container.querySelector('.state-illustration .empty-state-art .ink-plate'),
    ).not.toBeNull();
    expect(container.querySelector('.empty-state-art-mascot')).toBeNull();
  });

  it('retires podium-scene.webp from the three SheetEmpty seats', () => {
    for (const f of [
      'components/institutional/kit.tsx',
      'pages/student/CalendarPage.tsx',
      'pages/student/JobsPage.tsx',
    ]) {
      expect(src(f), f).not.toContain('podium-scene');
    }
    // the plate mounts in the exact seat the raster used to occupy
    const { container } = render(
      <SheetEmpty title="x" art={<EmptyResultsPlate />} />,
    );
    expect(container.querySelector('.sg-empty-art .ink-plate')).not.toBeNull();
  });
});
