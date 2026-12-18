import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { WeekStrip } from '../components/student';

describe('r443 · WeekStrip — the civil week rides the AUDIENCE zone (Africa/Tripoli), not the device clock', () => {
  it('a Sunday 22:00 UTC instant is Monday in Tripoli (UTC+2) — Monday cell inked, same Sun-first week', () => {
    // 2026-03-15T22:00:00Z == 2026-03-16 00:00:00 in Africa/Tripoli (Monday)
    const { container } = render(<WeekStrip now={new Date('2026-03-15T22:00:00Z')} />);
    const cells = [...container.querySelectorAll('.r319s-weekcell')];
    expect(cells).toHaveLength(7);
    // Sunday-first week containing Tripoli Monday 16 is Sun 15..Sat 21
    expect(cells.map((c) => c.querySelector('.r319s-weekcell-date')?.textContent))
      .toEqual(['15', '16', '17', '18', '19', '20', '21']);
    const inked = cells.filter((c) => c.className.includes('r319s-weekcell--today'));
    expect(inked).toHaveLength(1);
    expect(inked[0]!).toBe(cells[1]); // Monday = index 1 in Sunday-first
    expect(inked[0]!.getAttribute('aria-current')).toBe('date');
  });

  it('the same instant renders the same Tripoli week regardless of device assumption (Monday 01:00 UTC = Monday 03:00 Tripoli)', () => {
    // 2026-03-16T01:00:00Z == 2026-03-16 03:00:00 in Tripoli (still Monday)
    const { container } = render(<WeekStrip now={new Date('2026-03-16T01:00:00Z')} />);
    const cells = [...container.querySelectorAll('.r319s-weekcell')];
    expect(cells.map((c) => c.querySelector('.r319s-weekcell-date')?.textContent))
      .toEqual(['15', '16', '17', '18', '19', '20', '21']);
    const inked = cells.filter((c) => c.className.includes('r319s-weekcell--today'));
    expect(inked).toHaveLength(1);
    expect(inked[0]).toBe(cells[1]); // Monday
  });

  it('a Tripoli Sunday 23:00 (2026-03-15T21:00:00Z) stays in the Sunday cell', () => {
    // 2026-03-15T21:00:00Z == 2026-03-15 23:00:00 in Tripoli (still Sunday)
    const { container } = render(<WeekStrip now={new Date('2026-03-15T21:00:00Z')} />);
    const cells = [...container.querySelectorAll('.r319s-weekcell')];
    expect(cells.map((c) => c.querySelector('.r319s-weekcell-date')?.textContent))
      .toEqual(['15', '16', '17', '18', '19', '20', '21']);
    const inked = cells.filter((c) => c.className.includes('r319s-weekcell--today'));
    expect(inked[0]!).toBe(cells[0]); // Sunday
  });
});
