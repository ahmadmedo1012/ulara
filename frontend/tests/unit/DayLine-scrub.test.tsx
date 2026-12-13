/**
 * r424-F1 — DayLine round 2 (vs Linear · Apple Fitness · Notion Calendar):
 * the pure model gains (finished / totalClassMin / elapsedClassMin /
 * dayPct), the block-register + focus helpers, and the readout copy;
 * the component gains the scrub slider (native range over the fitted
 * window, Arabic readout, «عودة إلى الآن» reset), the day ring (lived
 * minutes over scheduled, with a real aria-label) and block states.
 * The r421 contract (fitted window, lanes, ticks, sr-only list) stays.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DayLine, {
  buildDayLine,
  blockStateAt,
  dayFocusAt,
  dayReadout,
  type DaySlot,
} from '../../src/components/student/DayLine';

const slot = (id: string, start: string, end: string, title = `حصة ${id}`): DaySlot => ({
  id,
  title,
  code: `C${id}`,
  room: `قاعة ${id}`,
  start,
  end,
});

const DAY: DaySlot[] = [
  slot('a', '09:00', '10:30', 'الخوارزميات'),
  slot('b', '11:00', '12:00', 'قواعد البيانات'),
  slot('c', '13:00', '15:00', 'الذكاء الاصطناعي'),
];

describe('buildDayLine — the day-ring datum (r424-F1)', () => {
  it('counts lived minutes over scheduled minutes at midday', () => {
    /* 10:15 — inside the first slot: 75 lived of 90+60+120 = 270 → 28% */
    const m = buildDayLine(DAY, 10 * 60 + 15);
    expect(m.totalClassMin).toBe(270);
    expect(m.elapsedClassMin).toBe(75);
    expect(m.dayPct).toBe(28);
    expect(m.finished).toBe(0);
    expect(m.current?.id).toBe('a');
  });

  it('reads 100% and finished=3 after the last end', () => {
    const m = buildDayLine(DAY, 16 * 60);
    expect(m.dayPct).toBe(100);
    expect(m.finished).toBe(3);
    expect(m.remaining).toBe(0);
    expect(m.next).toBeNull();
  });

  it('reads 0% before the first start, and the empty day stays 0', () => {
    expect(buildDayLine(DAY, 7 * 60).dayPct).toBe(0);
    const empty = buildDayLine([], 10 * 60);
    expect(empty.dayPct).toBe(0);
    expect(empty.totalClassMin).toBe(0);
    expect(empty.elapsedClassMin).toBe(0);
  });
});

describe('blockStateAt / dayFocusAt / dayReadout (r424-F1)', () => {
  const { blocks } = buildDayLine(DAY, 0);

  it('registers blocks by the displayed minute', () => {
    expect(blocks.map((b) => blockStateAt(b, 10 * 60 + 15))).toEqual([
      'current',
      'upcoming',
      'upcoming',
    ]);
    expect(blocks.map((b) => blockStateAt(b, 12 * 60 + 30))).toEqual([
      'done',
      'done',
      'upcoming',
    ]);
    expect(blocks.map((b) => blockStateAt(b, 16 * 60))).toEqual(['done', 'done', 'done']);
  });

  it('focuses the running slot, else the next ahead, else the last done', () => {
    expect(dayFocusAt(blocks, 11 * 60 + 30)?.block.slot.id).toBe('b');
    expect(dayFocusAt(blocks, 11 * 60 + 30)?.state).toBe('current');
    expect(dayFocusAt(blocks, 12 * 60 + 30)?.block.slot.id).toBe('c');
    expect(dayFocusAt(blocks, 12 * 60 + 30)?.state).toBe('upcoming');
    expect(dayFocusAt(blocks, 16 * 60)?.block.slot.id).toBe('c');
    expect(dayFocusAt(blocks, 16 * 60)?.state).toBe('done');
    expect(dayFocusAt([], 600)).toBeNull();
  });

  it('writes the Arabic readout for each register', () => {
    const running = dayFocusAt(blocks, 11 * 60 + 30);
    expect(dayReadout(running, 11 * 60 + 30, true)).toContain('جارية');
    expect(dayReadout(running, 11 * 60 + 30, true)).toContain('قواعد البيانات');
    const ahead = dayFocusAt(blocks, 8 * 60);
    expect(dayReadout(ahead, 8 * 60, true)).toContain('التالية');
    const done = dayFocusAt(blocks, 16 * 60);
    expect(dayReadout(done, 16 * 60, true)).toContain('انتهى دوام اليوم');
    /* at rest (following the clock) the readout invites the scrub */
    expect(dayReadout(running, 11 * 60 + 30, false)).toContain('اسحب لتصفّح بقية اليوم');
    expect(dayReadout(null, 600, true)).toBe('');
  });
});

describe('DayLine — the scrubber + ring (r424-F1)', () => {
  it('renders the ring with its real datum and the range over the window', () => {
    /* Real clock is far outside the 08:00–16:00 window in most runners;
       the ring datum follows new Date() — assert structure only here. */
    const { container } = render(<DayLine name="سلمى" slots={DAY} />);
    expect(container.querySelector('.dline-ring')).not.toBeNull();
    expect(container.querySelector('.dline-ring')?.getAttribute('role')).toBe('img');
    expect(container.querySelector('.dline-ring')?.getAttribute('aria-label')).toMatch(/٪/);

    const range = screen.getByLabelText('تصفّح خط اليوم') as HTMLInputElement;
    expect(range.type).toBe('range');
    expect(Number(range.min)).toBe(510); /* 08:30 — fitted window start (first slot 09:00, floored hour − 30) */
    expect(Number(range.max)).toBe(930); /* 15:30 — fitted window end (last end 15:00, ceiled hour + 30) */
    expect(range.getAttribute('aria-valuetext')).toContain('اسحب لتصفّح بقية اليوم');
  });

  it('scrubbing re-registers the blocks and offers the reset', () => {
    const { container } = render(<DayLine slots={DAY} />);
    const range = screen.getByLabelText('تصفّح خط اليوم');
    fireEvent.change(range, { target: { value: '780' } }); /* 13:00 — slot c starts */
    const states = [...container.querySelectorAll('.dline-block')].map((b) =>
      b.getAttribute('data-state'),
    );
    expect(states).toEqual(['done', 'done', 'current']);
    expect(screen.getByText('عودة إلى الآن')).toBeTruthy();
    expect(container.textContent).toContain('جارية');
    fireEvent.click(screen.getByText('عودة إلى الآن'));
    expect(screen.queryByText('عودة إلى الآن')).toBeNull();
  });

  it('keeps the honest empty seat and the pending mirror (no slider)', () => {
    const { container, rerender } = render(<DayLine slots={[]} />);
    expect(container.querySelector('.dline-range')).toBeNull();
    expect(container.textContent).toContain('يوم مفتوح');
    rerender(<DayLine slots={[]} pending />);
    expect(container.querySelector('.dline-skel-slider')).not.toBeNull();
    expect(container.querySelector('.dline-range')).toBeNull();
  });

  it('announces the live clock minute in the beat at rest', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 15, 10, 15));
    try {
      const { container } = render(<DayLine slots={DAY} />);
      expect(container.textContent).toContain('الآن · 10:15');
      expect(container.querySelector('.dline-ring')?.getAttribute('aria-label')).toBe(
        'مضى 28٪ من وقت محاضرات اليوم',
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
