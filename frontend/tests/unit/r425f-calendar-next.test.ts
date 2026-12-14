/** r425 FS5 — calendar pure helpers: the legend kind filter and
 * the next-upcoming-event pick (day-bucketed, timed first). */
import { describe, expect, it } from 'vitest';
import {
  visibleEventsByKind,
  nextUpcomingEvent,
} from '../../src/pages/student/CalendarPage';
import type { CalendarEvent } from '../../src/lib/calendar';

const ev = (id: string, kind: CalendarEvent['kind'], dayKey: string, time: string | null): CalendarEvent =>
  ({ id, kind, dayKey, time, title: id, to: '/x' });

const DAY = [
  ev('a', 'class', '2026-03-02', '09:00'),
  ev('b', 'exam', '2026-03-02', '11:00'),
  ev('c', 'assignment', '2026-03-03', null),
  ev('d', 'class', '2026-03-01', '08:00'),
];

describe('r425 FS5 — visibleEventsByKind', () => {
  it("'all' keeps every event in order", () => {
    expect(visibleEventsByKind(DAY, 'all').map((e) => e.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('a kind narrows to that kind only', () => {
    expect(visibleEventsByKind(DAY, 'class').map((e) => e.id)).toEqual(['a', 'd']);
    expect(visibleEventsByKind(DAY, 'live')).toHaveLength(0);
  });
});

describe('r425 FS5 — nextUpcomingEvent', () => {
  it('picks the nearest day, earliest timed event first', () => {
    expect(nextUpcomingEvent(DAY, '2026-03-02')?.id).toBe('a');
    expect(nextUpcomingEvent(DAY, '2026-03-03')?.id).toBe('c');
  });

  it('returns null when nothing is at/after the from-day', () => {
    expect(nextUpcomingEvent(DAY, '2026-03-04')).toBeNull();
  });
});
