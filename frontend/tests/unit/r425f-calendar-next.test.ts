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
  it('orders the remaining events by Tripoli wall-clock minute', () => {
    expect(nextUpcomingEvent(DAY, new Date('2026-03-02T07:00:00Z'))?.id).toBe('a');
    expect(nextUpcomingEvent(DAY, new Date('2026-03-02T07:01:00Z'))?.id).toBe('b');
    expect(nextUpcomingEvent(DAY, new Date('2026-03-02T09:01:00Z'))?.id).toBe('c');
  });

  it('uses the Libya date at midnight rather than the UTC date', () => {
    const events = [
      ev('midnight', 'exam', '2026-03-03', '00:00'),
      ev('after', 'assignment', '2026-03-03', '00:02'),
    ];
    expect(nextUpcomingEvent(events, new Date('2026-03-02T22:01:00Z'))?.id).toBe('after');
  });

  it('keeps an untimed day item behind its timed items and honors the 30-day horizon', () => {
    const events = [ev('untimed', 'class', '2026-03-02', null), DAY[0]!, ev('far', 'exam', '2026-04-02', '09:00')];
    expect(nextUpcomingEvent(events, new Date('2026-03-02T06:00:00Z'))?.id).toBe('a');
    expect(nextUpcomingEvent(events.slice(2), new Date('2026-03-02T06:00:00Z'))).toBeNull();
    expect(nextUpcomingEvent([ev('last-day', 'exam', '2026-04-01', '09:00')], new Date('2026-03-02T06:00:00Z'))?.id).toBe('last-day');
  });

  it('returns null when nothing is at/after the from-day', () => {
    expect(nextUpcomingEvent(DAY, new Date('2026-03-04T07:00:00Z'))).toBeNull();
  });
});
