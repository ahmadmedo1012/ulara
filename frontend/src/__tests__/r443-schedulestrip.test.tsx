import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ScheduleStrip } from '../components/patterns/indicators';

const EMPTY = [[], [], [], [], [], [], []] as ReadonlyArray<ReadonlyArray<never>>;

describe('r443 · ScheduleStrip — the week header rides the AUDIENCE civil day', () => {
  it('a Sunday 22:00 UTC instant is Tripoli Monday: the Monday header is today, dates 15..21', () => {
    const { container } = render(
      <ScheduleStrip columns={EMPTY} now={new Date('2026-03-15T22:00:00Z')} />,
    );
    const days = [...container.querySelectorAll('.ind-sched-day')];
    expect(days).toHaveLength(7);
    // Sunday-first week containing Tripoli Monday 16 March 2026
    expect(days.map((d) => d.querySelector('.ind-sched-date')?.textContent))
      .toEqual(['15', '16', '17', '18', '19', '20', '21']);
    const today = days.filter((d) => d.getAttribute('aria-current') === 'date');
    expect(today).toHaveLength(1);
    expect(today[0]).toBe(days[1]); // Monday
  });

  it('a Tripoli Sunday 23:00 (21:00Z) stays on the Sunday column', () => {
    const { container } = render(
      <ScheduleStrip columns={EMPTY} now={new Date('2026-03-15T21:00:00Z')} />,
    );
    const days = [...container.querySelectorAll('.ind-sched-day')];
    const today = days.filter((d) => d.getAttribute('aria-current') === 'date');
    expect(today).toHaveLength(1);
    expect(today[0]).toBe(days[0]); // Sunday
  });
});
