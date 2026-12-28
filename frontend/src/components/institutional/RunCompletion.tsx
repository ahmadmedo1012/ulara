import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  apiErrorMessage,
  useIssueCertificates,
  useRevokeCertificate,
  useRunCompletion,
  useSetCompletionRule,
  type CourseRun,
  type RunCompletion as Completion,
} from '../../hooks/useResources';
import { formatCertificateCode } from '../../lib/certificate-code';
import { toast } from '../../lib/toast';
import { AlertRow, FormField } from '../primitives';

const FALLBACK = 'لم يستجب الخادم للطلب. إعادة المحاولة.';

/** Who finished one run, and their certificates of attendance. */
export function RunCompletion({ run, onDone }: { run: CourseRun; onDone: () => void }) {
  const completion = useRunCompletion(run.id);
  return (
    <>
      <div className="flex items-center justify-between" style={{ marginBlockEnd: 'var(--sp-3)' }}>
        <p className="text-sm ulara-break">شهادات «{run.term}»</p>
        <button type="button" className="btn ghost sm" onClick={onDone}>رجوع</button>
      </div>
      {completion.isPending ? (
        <p className="text-sm text-muted">جارٍ تحميل المتدرّبين…</p>
      ) : completion.isError ? (
        <AlertRow color="red" icon={AlertTriangle} title="تعذّر تحميل الإتمام" description={apiErrorMessage(completion.error, FALLBACK)} />
      ) : (
        <Roster offeringId={run.id} data={completion.data} />
      )}
    </>
  );
}

function Roster({ offeringId, data }: { offeringId: string; data: Completion }) {
  const rule = useSetCompletionRule(offeringId);
  const issue = useIssueCertificates(offeringId);
  const revoke = useRevokeCertificate(offeringId);
  const [pct, setPct] = useState(data.minAttendancePct?.toString() ?? '');
  const [revoking, setRevoking] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const value = Number(pct);
  const validPct = Number.isInteger(value) && value >= 1 && value <= 100;
  const locked = data.students.some((s) => s.certificate);
  const due = data.students.filter((s) => s.eligible && !s.certificate).map((s) => s.studentId);
  const failed = [rule, issue, revoke].find((m) => m.isError);

  return (
    <>
      <p className="text-sm text-muted" style={{ marginBlockEnd: 'var(--sp-3)' }}>
        {data.licence === 'VERIFIED'
          ? 'ترخيص الجهة: تحقّقت منه ULARA.'
          : data.licence === 'DECLARED'
            ? 'ترخيص الجهة: مسجّل ولم تتحقّق منه ULARA بعد، فلا تُصدر الشهادات قبل ذلك.'
            : 'ترخيص الجهة: لا يوجد ترخيص ساري مسجّل. سجّلوه لتتحقّق منه ULARA قبل إصدار الشهادات.'}
      </p>
      <FormField
        label="نسبة الحضور المطلوبة (%)"
        id="completion-pct"
        hint={locked ? 'ثابتة ما دامت للدفعة شهادات سارية.' : 'المتأخّر يُحسب نصف حضور، والغياب بعذر لا يُحسب حضورًا.'}
      >
        <input className="input" type="number" min={1} max={100} inputMode="numeric" value={pct} disabled={locked} onChange={(e) => setPct(e.target.value)} />
      </FormField>
      {!locked && (
        <button
          type="button"
          className="btn ghost sm"
          disabled={!validPct || value === data.minAttendancePct || rule.isPending}
          onClick={() => rule.mutate(value, { onSuccess: () => toast.success('حُفظ الشرط.', { title: 'تمّ الحفظ' }) })}
        >
          حفظ الشرط
        </button>
      )}
      {data.blocker && <p className="text-sm text-muted" role="status" style={{ marginBlockStart: 'var(--sp-3)' }}>لا يمكن الإصدار بعد: {data.blocker}.</p>}
      {data.students.length === 0 ? (
        <p className="text-sm text-muted">لا يوجد متدرّبون مسجّلون في هذه الدفعة.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 'var(--sp-3) 0 0', padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
          {data.students.map((student) => (
            <li key={student.studentId}>
              <div className="flex items-center justify-between" style={{ gap: 'var(--sp-3)' }}>
                <span className="ulara-break">
                  <strong>{student.name}</strong>
                  <span className="text-sm text-muted" style={{ display: 'block' }}>
                    الحضور {student.attendancePct}%
                    {!student.certificate && !data.blocker && (student.eligible ? ' · يستوفي الشرط' : ' · لا يستوفي الشرط')}
                  </span>
                  {student.certificate && (
                    <a className="text-sm" href={`/verify/${student.certificate.code}`} target="_blank" rel="noreferrer">
                      الشهادة <bdi dir="ltr">{formatCertificateCode(student.certificate.code)}</bdi>
                    </a>
                  )}
                </span>
                {student.certificate && revoking !== student.certificate.id && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    style={{ flexShrink: 0 }}
                    aria-label={`إلغاء شهادة ${student.name}`}
                    onClick={() => { setRevoking(student.certificate!.id); setReason(''); }}
                  >
                    إلغاء
                  </button>
                )}
              </div>
              {student.certificate && revoking === student.certificate.id && (
                <div style={{ marginBlockStart: 'var(--sp-2)' }}>
                  <FormField label="سبب الإلغاء" id="revoke-reason" hint="يُحفظ في السجلّ ولا يظهر للعموم">
                    <input className="input" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
                  </FormField>
                  <div className="flex" style={{ gap: 'var(--sp-2)' }}>
                    <button
                      type="button"
                      className="btn ghost sm"
                      disabled={reason.trim().length < 3 || revoke.isPending}
                      onClick={() => revoke.mutate({ id: revoking, reason: reason.trim() }, { onSuccess: () => setRevoking(null) })}
                    >
                      تأكيد إلغاء الشهادة
                    </button>
                    <button type="button" className="btn ghost sm" onClick={() => setRevoking(null)}>تراجع</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {failed && <AlertRow color="red" icon={AlertTriangle} title="لم يُنفَّذ الطلب" description={apiErrorMessage(failed.error, FALLBACK)} />}
      {data.licence === 'VERIFIED' && due.length > 0 && (
        <button
          type="button"
          className="btn primary"
          style={{ marginBlockStart: 'var(--sp-3)' }}
          disabled={issue.isPending}
          onClick={() => issue.mutate(due, { onSuccess: () => toast.success('صدرت الشهادات.', { title: 'تمّ الإصدار' }) })}
        >
          {issue.isPending ? 'جارٍ الإصدار…' : `إصدار الشهادات للمستوفين (${due.length})`}
        </button>
      )}
    </>
  );
}
