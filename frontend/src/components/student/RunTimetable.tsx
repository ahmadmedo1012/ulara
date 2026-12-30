import { useState } from 'react';
import { SheetSection } from '../patterns';
import { BarCount } from '.';
import { useRunSessions, type RunSession } from '../../hooks/useResources';
import { countAr, formatDateAr } from '../../lib/format';
import { AUDIENCE_TZ, formatDate, formatTime } from '../../utils/numbers';

const clock = (iso: string) => formatTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone: AUDIENCE_TZ });

/** Running and coming sessions first (soonest first), then past ones, newest first. */
function upcomingFirst(sessions: RunSession[], now: number) {
  const past = (s: RunSession) => Date.parse(s.endsAt) < now;
  return [...sessions].sort((a, b) =>
    Number(past(a)) - Number(past(b)) || (past(a) ? -1 : 1) * a.startsAt.localeCompare(b.startsAt));
}

/**
 * A learner's dated sessions of a run. Courses that schedule none show nothing;
 * a failed read is said, so it never passes for "no sessions".
 */
export function RunTimetable({ offeringId }: { offeringId: string }) {
  const sessions = useRunSessions(offeringId);
  const [now] = useState(() => Date.now());
  const rows = sessions.data ?? [];
  if (!rows.length && !sessions.isError) return null;
  return (
    <section aria-label="جدول جلسات الدفعة">
      <SheetSection
        title="الجلسات"
        pad="none"
        aside={rows.length ? <BarCount n={rows.length} srLabel={countAr(rows.length, ['جلسة واحدة', 'جلستان', 'جلسات', 'جلسة'])} /> : undefined}
      >
        {!rows.length ? (
          <div className="sg-pad-in">
            <div className="ledger-row ledger-row-flat" role="alert">
              <span className="ledger-lead"><b>الجلسات</b></span>
              <span className="ledger-what">
                تعذَّر تحميل جدول الجلسات.{' '}
                <button type="button" className="btn ghost sm" onClick={() => sessions.refetch()}>إعادة المحاولة</button>
              </span>
            </div>
          </div>
        ) : (
          <div className="sg-pad-in flex-col gap-2">
            {upcomingFirst(rows, now).map((s) => {
              const joinable = !s.cancelledAt && Date.parse(s.endsAt) >= now && !!s.link && /^https?:\/\//.test(s.link);
              return (
                <div key={s.id} className="list-row">
                  <span className="list-row-meta"><bdi className="font-mono">{formatDateAr(s.startsAt)}</bdi></span>
                  <div className="list-row-body">
                    <div className="list-row-title">{s.topic?.trim() ? s.topic : 'جلسة'}</div>
                    <div className="list-row-sub">
                      {`${formatDate(new Date(s.startsAt), { weekday: 'long', timeZone: AUDIENCE_TZ })} من ${clock(s.startsAt)} إلى ${clock(s.endsAt)}`}
                      {s.facility?.nameAr || s.room ? ` · ${s.facility?.nameAr ?? s.room}` : ''}
                      {s.trainer ? ` · المدرّب: ${s.trainer.firstName} ${s.trainer.lastName}` : ''}
                    </div>
                  </div>
                  {s.cancelledAt ? <span className="sg-flag" data-tone="danger">أُلغيت</span> : null}
                  {joinable ? (
                    <a className="btn ghost sm" href={s.link!} target="_blank" rel="noopener noreferrer" aria-label={`رابط لقاء ${formatDateAr(s.startsAt)}`}>
                      رابط اللقاء
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </SheetSection>
    </section>
  );
}
