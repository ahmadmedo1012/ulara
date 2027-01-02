import { ErrorState } from '../primitives/States';
import { RowList, RowItem, SheetSection } from '../patterns';
import type { useUpcomingSessions, UpcomingSession } from '../../hooks/useUpcomingSessions';
import { tripoliDayKey } from '../../lib/calendar';
import { tripoliClock, tripoliDayLabel } from './tripoliClock';

/** The upcoming dated sessions, one sheet per Tripoli day. Nothing when there are none. */
export function DatedSessions({ feed }: { feed: ReturnType<typeof useUpcomingSessions> }) {
  if (feed.isError) {
    return <ErrorState message="تعذَّر تحميل الجلسات القادمة" error={feed.error} onRetry={() => feed.refetch()} />;
  }
  if (feed.sessions.length === 0) return null;
  const days = new Map<string, UpcomingSession[]>();
  for (const s of feed.sessions) {
    const key = tripoliDayKey(s.startsAt);
    days.set(key, [...(days.get(key) ?? []), s]);
  }
  return (
    <div className="flex-col gap-5">
      {[...days].map(([key, sessions]) => {
        const label = tripoliDayLabel(sessions[0]!.startsAt);
        return (
          <SheetSection key={key} title={label} pad="none">
            <RowList aria-label={`جلسات ${label}`}>
              {sessions.map((s) => {
                const place = s.room ?? s.facilityName;
                const cancelled = s.status === 'CANCELLED';
                return (
                  <RowItem
                    key={s.id}
                    leading={<bdi className="font-mono">{tripoliClock(s.startsAt)} — {tripoliClock(s.endsAt)}</bdi>}
                    title={cancelled ? <><s>{s.courseName}</s> <span className="sg-flag" data-tone="warning">ملغاة</span></> : s.courseName}
                    meta={[s.topic, place, s.as === 'LEARNER' ? s.trainerName : null].filter(Boolean).join(' · ')}
                    trailing={!cancelled && s.link && /^https:\/\//i.test(s.link)
                      ? <a className="btn ghost sm" href={s.link} target="_blank" rel="noreferrer">رابط الجلسة</a>
                      : null}
                  />
                );
              })}
            </RowList>
          </SheetSection>
        );
      })}
    </div>
  );
}
