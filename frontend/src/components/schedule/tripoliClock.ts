import type { UpcomingSession } from '../../hooks/useUpcomingSessions';
const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Tripoli', hour: '2-digit', minute: '2-digit', hour12: false });
const DAY = new Intl.DateTimeFormat('ar-LY-u-nu-latn', { timeZone: 'Africa/Tripoli', weekday: 'long', day: 'numeric', month: 'long' });

export const tripoliClock = (iso: string) => CLOCK.format(new Date(iso));
export const tripoliDayLabel = (iso: string) => DAY.format(new Date(iso));

/** The sessions as print rows, one entry per Tripoli day in the feed's order. */
export function datedDocDays(sessions: ReadonlyArray<UpcomingSession>) {
  const days = new Map<string, Array<{ time: string; startTime: string; name: string; room: string; teacher: string }>>();
  for (const s of sessions) {
    const day = tripoliDayLabel(s.startsAt);
    const startTime = tripoliClock(s.startsAt);
    days.set(day, [...(days.get(day) ?? []), {
      time: `${startTime} — ${tripoliClock(s.endsAt)}`,
      startTime,
      name: s.status === 'CANCELLED' ? `ملغاة: ${s.courseName}` : s.courseName,
      room: s.room ?? s.facilityName ?? '—',
      teacher: s.trainerName ?? '—',
    }]);
  }
  return [...days].map(([day, items]) => ({ day, items }));
}
