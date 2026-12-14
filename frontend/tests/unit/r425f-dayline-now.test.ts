/** r425 FS6 — the hub now-line helpers: minutes left in the
 * running slot + the course-page target a slot carries. */
import { describe, expect, it } from 'vitest';
import {
  minutesLeftInSlot,
  slotTarget,
  type DaySlot,
} from '../../src/components/student/DayLine';

const slot = (over: Partial<DaySlot>): DaySlot => ({
  id: 's1', title: 'مقدمة في الخوارزميات', code: 'CS101', start: '09:00', end: '10:30', ...over,
});

describe('r425 FS6 — minutesLeftInSlot', () => {
  it('counts down to the slot end while it runs', () => {
    expect(minutesLeftInSlot(slot({}), 10 * 60)).toBe(30); // 10:00 -> 10:30
    expect(minutesLeftInSlot(slot({}), 9 * 60)).toBe(90);
  });

  it('is zero when the slot has ended, is missing, or never parses', () => {
    expect(minutesLeftInSlot(slot({}), 11 * 60)).toBe(0);
    expect(minutesLeftInSlot(null, 10 * 60)).toBe(0);
    expect(minutesLeftInSlot(slot({ end: '—' }), 10 * 60)).toBe(0);
  });
});

describe('r425 FS6 — slotTarget', () => {
  it('returns the course page when the slot carries one', () => {
    expect(slotTarget(slot({ to: '/student/courses/off_1' }))).toBe('/student/courses/off_1');
  });

  it('returns null without a target (plain block, no dead link)', () => {
    expect(slotTarget(slot({}))).toBeNull();
    expect(slotTarget(null)).toBeNull();
  });
});
