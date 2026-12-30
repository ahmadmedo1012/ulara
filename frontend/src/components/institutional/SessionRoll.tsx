import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { AlertTriangle } from 'lucide-react';
import { apiErrorMessage, useSaveRoll, useSessionRoll, type RollStatus, type RunSession } from '../../hooks/useResources';
import { toast } from '../../lib/toast';
import { AlertRow } from '../primitives';
import { ConfirmDialog } from '../owner/ConfirmDialog';

const LABEL: Record<RollStatus, string> = { PRESENT: 'حاضر', ABSENT: 'غائب', LATE: 'متأخّر', EXCUSED: 'بعذر' };

/** Roll call of one dated session. Nobody is marked until the user says so. */
export function SessionRoll({ offeringId, session, title, onDone, onDirtyChange }: {
  offeringId: string; session: RunSession; title: string; onDone: () => void;
  /** Lets the host lock whatever would swap this roll out. */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const roll = useSessionRoll(offeringId, session.id);
  const save = useSaveRoll(offeringId, session.id);
  const [picked, setPicked] = useState<Record<string, RollStatus>>({});
  const rows = roll.data ?? [];
  const statusOf = (studentId: string, saved: RollStatus | null) => picked[studentId] ?? saved;
  const records = rows.flatMap((row) => {
    const status = statusOf(row.studentId, row.status);
    return status ? [{ studentId: row.studentId, status }] : [];
  });
  const unmarked = rows.length - records.length;
  const dirty = rows.some((row) => statusOf(row.studentId, row.status) !== row.status);
  const [asking, setAsking] = useState(false);
  const [followed, setFollowed] = useState<HTMLAnchorElement | null>(null);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    // In-app links never unload the page, so catch the click before the router does.
    // ponytail: the browser's Back button is not caught; that needs a data router.
    const hold = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      // A same-page anchor (the skip link) leaves nothing behind.
      if (!link || link.getAttribute('href')!.startsWith('#') || link.target === '_blank' || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      setFollowed(link);
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', hold, true);
    onDirtyChange?.(true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', hold, true);
      onDirtyChange?.(false);
    };
  }, [dirty, onDirtyChange]);
  const leave = () => {
    if (!followed) return onDone();
    // Closing the dialog steps history back over its own entry. A click replayed
    // before that lands is undone by it, so wait for the step.
    const overlay = (window.history.state as { ularaOverlay?: string } | null)?.ularaOverlay;
    if (overlay) window.addEventListener('popstate', () => setTimeout(() => followed.click()), { once: true });
    // Drop the marks first so the guard is gone.
    flushSync(() => { setPicked({}); setFollowed(null); setAsking(false); });
    if (!overlay) followed.click();
  };

  return (
    <>
      <div className="flex items-center justify-between" style={{ gap: 'var(--sp-3)', marginBlockEnd: 'var(--sp-3)' }}>
        <p className="text-sm ulara-break">حضور {title}</p>
        <button type="button" className="btn ghost sm" onClick={() => (dirty ? setAsking(true) : onDone())}>رجوع</button>
      </div>
      <ConfirmDialog
        open={asking || followed !== null}
        title="علامات غير محفوظة"
        message="الخروج الآن يُسقط العلامات التي لم تُحفظ."
        confirmLabel="خروج دون حفظ"
        cancelLabel="متابعة التسجيل"
        danger
        onConfirm={leave}
        onCancel={() => { setAsking(false); setFollowed(null); }}
      />
      {roll.isPending ? (
        <p className="text-sm text-muted">جارٍ تحميل المتدرّبين…</p>
      ) : roll.isError ? (
        <AlertRow color="red" icon={AlertTriangle} title="تعذّر تحميل الحضور" description={apiErrorMessage(roll.error, 'لم يستجب الخادم للطلب.')} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">لا يوجد متدرّبون مسجّلون في هذه الدفعة.</p>
      ) : (
        <>
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => setPicked(Object.fromEntries(rows.map((row) => [row.studentId, statusOf(row.studentId, row.status) ?? 'PRESENT'])))}
          >
            الباقون حاضرون
          </button>
          <ul style={{ listStyle: 'none', margin: 'var(--sp-3) 0 0', padding: 0, display: 'grid', gap: 'var(--sp-2)' }}>
            {rows.map((row) => (
              <li key={row.studentId} className="flex items-center justify-between" style={{ gap: 'var(--sp-3)' }}>
                <span className="ulara-break">{row.name}</span>
                <select
                  className="input"
                  style={{ width: 'auto', flexShrink: 0 }}
                  aria-label={`حضور ${row.name}`}
                  value={statusOf(row.studentId, row.status) ?? ''}
                  onChange={(e) => setPicked({ ...picked, [row.studentId]: e.target.value as RollStatus })}
                >
                  <option value="" disabled>لم يُسجَّل</option>
                  {Object.entries(LABEL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          {save.isError && (
            <AlertRow color="red" icon={AlertTriangle} title="تعذّر حفظ الحضور" description={apiErrorMessage(save.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')} />
          )}
          {unmarked > 0 && <p className="text-sm text-muted" style={{ marginBlockStart: 'var(--sp-2)' }}>بلا تسجيل: {unmarked}. يُحسب غيابًا إن حُفظت الجلسة.</p>}
          <button
            type="button"
            className="btn primary"
            style={{ marginBlockStart: 'var(--sp-3)' }}
            disabled={records.length === 0 || save.isPending}
            onClick={() => save.mutate(records, { onSuccess: () => { toast.success('حُفظ الحضور.', { title: 'تمّ الحفظ' }); onDone(); } })}
          >
            {save.isPending ? 'جارٍ الحفظ…' : 'حفظ الحضور'}
          </button>
        </>
      )}
    </>
  );
}
