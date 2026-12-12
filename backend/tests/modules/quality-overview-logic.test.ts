/**
 * Quality overview honesty fixes (r416 backend integration requests
 * #2 + #3) — DB-free pins for the two pure helpers extracted from
 * GET /quality/overview:
 *   - attendanceRates: `total` is the RAW count (the `|| 1` guard
 *     stays inside the division only — zero records must not report
 *     «سجل واحد»);
 *   - buildWeeklyActiveCurve: weeklyActiveEstimated is true when a
 *     day was pseudo-curved (zero sample) OR scaled up from thin
 *     samples (factor > 1) — a scaled day is an estimate, not a
 *     measurement.
 */
import { describe, expect, it } from 'vitest';
import { attendanceRates, buildWeeklyActiveCurve } from '../../src/http/routes/learning.routes';

const grp = (status: string, n: number) => ({ status, _count: { _all: n } });

describe('attendanceRates', () => {
  it('reports total 0 and 0% rates when there are no records at all', () => {
    expect(attendanceRates([])).toEqual({ presentRate: 0, lateRate: 0, absentRate: 0, total: 0 });
  });

  it('sums the real denominator and computes each rate against it', () => {
    const out = attendanceRates([grp('PRESENT', 8), grp('LATE', 1), grp('ABSENT', 1)]);
    expect(out.total).toBe(10);
    expect(out.presentRate).toBeCloseTo(80);
    expect(out.lateRate).toBeCloseTo(10);
    expect(out.absentRate).toBeCloseTo(10);
  });

  it('a single PRESENT record is 100% of a total of one (honestly)', () => {
    const out = attendanceRates([grp('PRESENT', 1)]);
    expect(out.total).toBe(1);
    expect(out.presentRate).toBe(100);
  });
});

describe('buildWeeklyActiveCurve', () => {
  const today = new Date('2026-12-11T00:00:00.000Z');
  const key = (daysAgo: number) =>
    new Date(today.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  it('flags estimated when thin samples are scaled up to the population', () => {
    // 3 sampled students against 300 total → factor 100 → today's
    // bucket renders 300. That is an extrapolation and must be flagged.
    const samples = new Map([[key(0), 3]]);
    const { weeklyActive, weeklyActiveEstimated } = buildWeeklyActiveCurve(samples, 300, today);
    expect(weeklyActive[6]).toBe(300);
    expect(weeklyActiveEstimated).toBe(true);
  });

  it('flags estimated when any day has no sample (pseudo-curve path)', () => {
    const samples = new Map([[key(0), 50]]);
    const { weeklyActiveEstimated } = buildWeeklyActiveCurve(samples, 50, today);
    expect(weeklyActiveEstimated).toBe(true);
  });

  it('does NOT flag when every day is sampled at full scale (factor 1)', () => {
    const samples = new Map<string, number>();
    for (let d = 0; d < 7; d += 1) samples.set(key(d), 10);
    // totalStudents 10, totalSamples 70 → factor max(1, floor(10/70))=1.
    const { weeklyActive, weeklyActiveEstimated } = buildWeeklyActiveCurve(samples, 10, today);
    expect(weeklyActive).toEqual([10, 10, 10, 10, 10, 10, 10].map((n) => Math.min(10, n)));
    expect(weeklyActiveEstimated).toBe(false);
  });

  it('keeps the curve at 7 entries oldest→newest', () => {
    const { weeklyActive } = buildWeeklyActiveCurve(new Map(), 0, today);
    expect(weeklyActive).toHaveLength(7);
    expect(weeklyActive.every((n) => n === 0)).toBe(true);
  });
});
