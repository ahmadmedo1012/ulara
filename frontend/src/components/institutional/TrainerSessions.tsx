import { useEffect, useState } from 'react';
import type { RunSession } from '../../hooks/useResources';
import { SessionRoll } from './SessionRoll';

const day = new Intl.DateTimeFormat('ar-LY-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
const clock = new Intl.DateTimeFormat('ar-LY-u-nu-latn', { hour: '2-digit', minute: '2-digit' });

/** Today and what is coming (soonest first), then past sessions, newest first. */
function todayFirst<S extends { startsAt: string }>(sessions: S[], now: number): S[] {
  const today = new Date(now).toISOString().slice(0, 10); // UTC day, as the server reads it
  const past = (s: S) => s.startsAt.slice(0, 10) < today;
  return [...sessions].sort((a, b) =>
    Number(past(a)) - Number(past(b)) || (past(a) ? -1 : 1) * a.startsAt.localeCompare(b.startsAt));
}

/** The trainer's side of a run's dated sessions: pick one that has started and take its roll call. */
/** A substitute session names its own run, which is not in the trainer's course list. */
type Session = RunSession & { offeringId?: string; courseName?: string };

export function TrainerSessions({ offeringId = '', sessions, onDirtyChange }: {
  offeringId?: string; sessions: Session[]; onDirtyChange?: (dirty: boolean) => void;
}) {
  const [rolling, setRolling] = useState<Session | null>(null);
  // Ticks, so a session opens its roll call while the list is on screen.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  if (rolling) {
    return (
      <SessionRoll
        offeringId={rolling.offeringId ?? offeringId}
        session={rolling}
        title={day.format(new Date(rolling.startsAt))}
        onDone={() => setRolling(null)}
        onDirtyChange={onDirtyChange}
      />
    );
  }
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
      {todayFirst(sessions, now).map((session) => {
        const name = [session.courseName, `${day.format(new Date(session.startsAt))} ${clock.format(new Date(session.startsAt))}`]
          .filter(Boolean).join(' · ');
        return (
          <li key={session.id} className="flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
            <span className="ulara-break" style={{ flex: '1 1 14rem' }}>
              <strong>{[session.courseName, day.format(new Date(session.startsAt))].filter(Boolean).join(' · ')}</strong>
              <span className="text-sm text-muted" style={{ display: 'block' }}>
                {[
                  `${clock.format(new Date(session.startsAt))} إلى ${clock.format(new Date(session.endsAt))}`,
                  session.facility?.nameAr ?? session.room,
                  session.topic,
                ].filter(Boolean).join(' · ')}
              </span>
              {session.link && (
                <a className="text-sm" href={session.link} target="_blank" rel="noreferrer">رابط اللقاء</a>
              )}
            </span>
            {new Date(session.startsAt).getTime() - 30 * 60 * 1000 <= now ? (
              <button type="button" className="btn ghost sm" onClick={() => setRolling(session)} aria-label={`حضور جلسة ${name}`}>
                الحضور
              </button>
            ) : (
              <span className="text-sm text-muted">لم تبدأ بعد</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
