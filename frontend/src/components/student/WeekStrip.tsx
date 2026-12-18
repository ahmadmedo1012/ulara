/**
 * WeekStrip — R319 §B2 · the today strip as a 7-cell week row.
 *
 * «مؤشرات»: the TODAY section opens with the current week as one
 * hairline row of 7 square cells — the app's own week order
 * (WEEKDAY_NAMES_AR, Sunday-first — the CalendarPage/schedule contract)
 * flowing RTL so الأحد sits inline-start. The CURRENT day cell is
 * INKED (ink fill, paper label — the deep-band inversion in miniature);
 * the other days stay plain with hairline separators; the date digits
 * are mono (Latin, the one-numeral convention).
 *
 * `now` is injectable so tests and the e2e clock freeze the strip
 * deterministically (FIXED_NOW 2026-03-15 is a Sunday → cell 0 inked,
 * dates 15–21).
 */
import { WEEKDAY_NAMES_AR, WEEKDAY_NAMES_AR_SHORT } from '../../lib/format';
import { AUDIENCE_TZ } from '../../utils/numbers';

const DAY_MS = 86_400_000;

/* r443 — the strip's «today» and the week's dates follow the AUDIENCE
   civil calendar (Africa/Tripoli — the zone every label already pins
   via formatDate/dayGroupLabelAr), not the device clock: a Sunday
   23:00 UTC instant is Monday 01:00 in Tripoli, and the strip must
   open the Tripoli week on every device. The en-CA trick (same as
   lib/format's civilDayKeyFormatter) yields the 'YYYY-MM-DD' civil day
   without offset arithmetic. */
const civilDayKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: AUDIENCE_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The 'YYYY-MM-DD' civil-day key of an instant in the audience zone. */
function civilDayKey(d: Date): string {
  return civilDayKeyFormatter.format(d);
}

export function WeekStrip({ now = new Date() }: { now?: Date }) {
  const todayKey = civilDayKey(now);
  const [y, m, day] = todayKey.split('-').map(Number);
  const todayUTC = Date.UTC(y!, m! - 1, day!);
  const dow = new Date(todayUTC).getUTCDay(); // 0 = Sunday — the WEEKDAY_NAMES_AR index
  const weekStart = todayUTC - dow * DAY_MS;
  return (
    <div className="r319s-weekstrip" role="group" aria-label="أسبوعك الحالي">
      {WEEKDAY_NAMES_AR.map((name, i) => {
        const isToday = i === dow;
        /* the civil day is a UTC-midnight instant — getUTCDate prints
           the Tripoli calendar date verbatim (no local re-tilt). */
        const civilDate = new Date(weekStart + i * DAY_MS).getUTCDate();
        return (
          <div
            key={name}
            className={isToday ? 'r319s-weekcell r319s-weekcell--today' : 'r319s-weekcell'}
            aria-current={isToday ? 'date' : undefined}
            aria-label={isToday ? `اليوم ${name}` : name}
          >
            <span className="r319s-weekcell-name">{WEEKDAY_NAMES_AR_SHORT[i]}</span>
            <bdi className="r319s-mono r319s-weekcell-date" dir="ltr" aria-hidden="true">
              {civilDate}
            </bdi>
            {isToday && <span className="sr-only">اليوم</span>}
          </div>
        );
      })}
    </div>
  );
}
