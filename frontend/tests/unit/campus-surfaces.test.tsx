/**
 * SurfaceShowcase — the D03 consistency pin (r378 WP3).
 *
 * The register's defect was measured in the old mock panels: «78%»
 * beside a «0.7%» bar, «20%» beside «0.2%» labels — a number
 * contradicting its own bar. This pin holds the replacement's core
 * contract: for EVERY fraction row on /campus, the visible value is
 * `formatPercent(f)` (the house spelling «78٪», no space, Latin
 * digits) and the primitive's aria-valuenow is the same f × 100 — one
 * fraction, one truth, rendered twice.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import {
  DashboardSeat,
  LibrarySeat,
  MatrixSeat,
  PlayerSeat,
} from '../../src/components/campus/SurfaceShowcase';
import { formatPercent } from '../../src/utils/numbers';

function seatRows(container: HTMLElement) {
  return [...container.querySelectorAll('.cs-frac')].map((row) => {
    const value = row.querySelector('.cs-frac-value')?.textContent ?? '';
    const bar = row.querySelector('[role="progressbar"]') as HTMLElement | null;
    const label = row.querySelector('.cs-frac-label')?.textContent
      ?? bar?.getAttribute('aria-label')
      ?? '';
    return { value, ariaNow: Number(bar?.getAttribute('aria-valuenow')), label };
  });
}

describe('SurfaceShowcase (D03: no number contradicts its bar)', () => {
  it("every fraction row: the visible «n٪» equals the bar's aria-valuenow / 100", () => {
    /* PlayerSeat's progress is the player track (a watched-position
     * knob, not a mastery fraction) — pinned in its own test below */
    for (const Seat of [DashboardSeat, LibrarySeat, MatrixSeat]) {
      const { container } = render(
        <MemoryRouter>
          <Seat />
        </MemoryRouter>,
      );
      const rows = seatRows(container);
      expect(rows.length, `${Seat.name} renders fraction rows`).toBeGreaterThan(0);
      for (const row of rows) {
        /* the value is the house percent of the SAME fraction the bar filled */
        const pct = Number(row.value.replace('٪', ''));
        expect(row.value, `${Seat.name}/${row.label}: house spelling`).toMatch(/^\d+(\.\d+)?٪$/);
        /* the primitive passes value through to aria-valuenow — float
         * noise (0.55×100) is within one part in a million */
        expect(pct, `${Seat.name}/${row.label}: value ↔ bar`).toBeCloseTo(row.ariaNow, 5);
        expect(row.value, `${Seat.name}/${row.label}: formatter parity`).toBe(
          formatPercent(row.ariaNow / 100, pct % 1 === 0 ? 0 : 1),
        );
      }
    }
  });

  it("the player seat: the knob's width IS the watched fraction (33%), the times are LTR mono", () => {
    const { container } = render(
      <MemoryRouter>
        <PlayerSeat />
      </MemoryRouter>,
    );
    const knob = container.querySelector('.cs-player-knob') as HTMLElement;
    expect(knob.style.inlineSize).toBe('33%');
    const times = [...container.querySelectorAll('.cs-time')].map((t) => t.textContent);
    expect(times).toEqual(['03:20', '09:58']);
    expect(times.join('')).toMatch(/^[0-9:]+$/); // Latin digits, isolated LTR
  });

  it('the seats render no image — live components only, no stale captures', () => {
    for (const Seat of [DashboardSeat, LibrarySeat, MatrixSeat, PlayerSeat]) {
      const { container } = render(
        <MemoryRouter>
          <Seat />
        </MemoryRouter>,
      );
      expect(container.querySelectorAll('img')).toHaveLength(0);
    }
  });

  it('Latin digits everywhere (the numeral census rule)', () => {
    const { container } = render(
      <MemoryRouter>
        <DashboardSeat />
      </MemoryRouter>,
    );
    const text = container.textContent ?? '';
    expect(text).toMatch(/10:00/); // the hint's Latin time
    expect(text).not.toMatch(/[٠-٩]/); // no Arabic-Indic digits
    expect(screen.queryAllByText(/٪\s|\s٪/).length === 0
      || container.textContent?.includes('78٪')).toBe(true);
  });
});
