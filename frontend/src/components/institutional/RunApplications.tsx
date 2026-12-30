import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { apiErrorMessage, type CourseRun } from '../../hooks/useResources';
import { useDecideApplication, useRunApplications } from '../../hooks/resources/applications';
import { AlertRow } from '../primitives';

/** One run's applications, oldest first. Approving is what takes a seat. */
export function RunApplications({ run, onDone }: { run: CourseRun; onDone: () => void }) {
  const queue = useRunApplications(run.id);
  const decide = useDecideApplication();
  // Rejecting is final for the learner, so it takes a second press.
  const [rejecting, setRejecting] = useState<string | null>(null);
  let waiting = 0;
  return (
    <>
      <p className="text-sm ulara-break" style={{ marginBlockEnd: 'var(--sp-3)' }}>طلبات التسجيل في دفعة «{run.term}»</p>
      {queue.isPending ? (
        <p className="text-sm text-muted">جارٍ تحميل الطلبات…</p>
      ) : queue.isError ? (
        <AlertRow
          color="red"
          icon={AlertTriangle}
          title="تعذّر تحميل الطلبات"
          description={apiErrorMessage(queue.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')}
          actions={<button type="button" className="btn ghost sm" onClick={() => queue.refetch()}>إعادة المحاولة</button>}
        />
      ) : queue.data.length === 0 ? (
        <p className="text-sm text-muted">لا توجد طلبات تنتظر قرارك.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
          {queue.data.map((row) => {
            const name = `${row.student.firstName} ${row.student.lastName}`;
            const place = row.status === 'WAITLISTED' ? ++waiting : null;
            return (
              <li key={row.id} className="flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
                <span className="ulara-break" style={{ flex: '1 1 14rem' }}>
                  <strong>{name}</strong>
                  <span className="text-sm text-muted" style={{ display: 'block' }}>
                    {place === null ? 'طلب جديد' : `قائمة الانتظار، رقم ${place}`} · <bdi>{row.student.email}</bdi>
                  </span>
                </span>
                <span className="flex" style={{ gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary sm"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: row.id, decision: 'approve' })}
                    aria-label={`قبول ${name}`}
                  >
                    قبول
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={decide.isPending}
                    aria-label={`${rejecting === row.id ? 'تأكيد رفض' : 'رفض'} ${name}`}
                    onClick={(event) => {
                      // The second half of a double-click is not a confirmation.
                      if (event.detail > 1) return;
                      if (rejecting === row.id) decide.mutate({ id: row.id, decision: 'reject' }, { onSettled: () => setRejecting(null) });
                      else setRejecting(row.id);
                    }}
                  >
                    {rejecting === row.id ? 'تأكيد الرفض' : 'رفض'}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {decide.isError && (
        <AlertRow color="red" icon={AlertTriangle} title="تعذّر تنفيذ القرار" description={apiErrorMessage(decide.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')} />
      )}
      <button type="button" className="btn ghost" onClick={onDone} style={{ marginBlockStart: 'var(--sp-3)' }}>رجوع</button>
    </>
  );
}
