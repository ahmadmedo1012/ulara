import { Link } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import { GiveUpSeat } from '../../components/student/GiveUpSeat';
import { MyCertificates } from '../../components/student/MyCertificates';
import { EmptyState, ErrorState, Skeleton } from '../../components/primitives/States';
import { PageFrame, PageHeader } from '../../components/patterns';
import { apiErrorMessage } from '../../hooks/useResources';
import {
  useApply,
  useCancelApplication,
  useMyApplications,
  useOpenRuns,
  type ApplicationStatus,
  type MyApplication,
  type OpenRun,
  type RunSummary,
} from '../../hooks/resources/applications';
import { toast } from '../../lib/toast';

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  PENDING: 'ينتظر قرار الجهة المنظِّمة',
  WAITLISTED: 'في قائمة الانتظار',
  APPROVED: 'مقبول',
  REJECTED: 'لم يُقبل',
  CANCELLED: 'ألغيته',
};
const MODE_LABEL = { IN_PERSON: 'حضوري', ONLINE: 'عن بُعد', HYBRID: 'مدمج' } as const;

const date = (iso: string) => new Date(iso).toLocaleDateString('ar-LY', { day: 'numeric', month: 'long', year: 'numeric' });

/** Dates, mode and price on one line. The price is information only: nothing is paid here. */
function details(run: RunSummary): string {
  return [
    run.term,
    run.startsAt ? `تبدأ ${date(run.startsAt)}` : null,
    run.deliveryMode ? MODE_LABEL[run.deliveryMode] : null,
    run.priceMillimes ? `${run.priceMillimes / 1000} د.ل، تُدفع خارج المنصّة` : null,
    run.registrationClosesAt ? `آخر موعد للطلب ${date(run.registrationClosesAt)}` : null,
  ].filter(Boolean).join(' · ');
}

const waiting = (status: ApplicationStatus) => status === 'PENDING' || status === 'WAITLISTED';

export default function OpenRunsPage() {
  const runs = useOpenRuns();
  const mine = useMyApplications();
  const apply = useApply();
  const cancel = useCancelApplication();
  const busy = apply.isPending || cancel.isPending;

  const send = (run: OpenRun) =>
    apply.mutate(run.id, {
      // The server decides the queue: a seat may have gone or freed since this list loaded.
      onSuccess: ({ status }) => toast.success(status === 'WAITLISTED' ? 'أنت الآن في قائمة الانتظار.' : 'أُرسل طلبك وينتظر القرار.', { title: run.course.name }),
      onError: (error) => toast.error(apiErrorMessage(error, 'تعذّر إرسال الطلب. إعادة المحاولة.'), { title: run.course.name }),
    });
  const withdraw = (row: MyApplication) =>
    cancel.mutate(row.id, {
      onError: (error) => toast.error(apiErrorMessage(error, 'تعذّر إلغاء الطلب. إعادة المحاولة.'), { title: row.offering.course.name }),
    });

  return (
    <PageFrame width="default">
      <PageHeader
        icon={CalendarPlus}
        title="دورات مفتوحة للتسجيل"
        keepDescription description="تطلب مقعدًا، وتقرّر الجهة المنظِّمة. إذا اكتمل العدد تدخل قائمة الانتظار."
      />

      {mine.isError && !mine.data && (
        <div style={{ marginBlockEnd: 'var(--sp-5)' }}>
          <ErrorState message={`تعذّر تحميل طلباتك. ${apiErrorMessage(mine.error, 'لم يستجب الخادم للطلب.')}`} onRetry={() => mine.refetch()} />
        </div>
      )}

      {!!mine.data?.length && (
        <section aria-labelledby="my-applications" style={{ marginBlockEnd: 'var(--sp-5)' }}>
          <h2 id="my-applications" className="card-title" style={{ marginBlockEnd: 'var(--sp-3)' }}>طلباتي</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            {mine.data.map((row) => (
              <li key={row.id} className="card flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
                <span className="ulara-break" style={{ flex: '1 1 14rem' }}>
                  <strong>{row.offering.course.name}</strong>
                  <span className="text-sm text-muted" style={{ display: 'block' }}>
                    {row.offering.term} · {row.offering.runStatus === 'CANCELLED' ? 'أُلغيت الدورة' : STATUS_LABEL[row.status]}
                    {row.offering.runStatus !== 'CANCELLED' && row.position !== null && `، رقم ${row.position}`}
                  </span>
                </span>
                {waiting(row.status) && row.offering.runStatus !== 'CANCELLED' && (
                  <button type="button" className="btn outline sm" disabled={busy} onClick={() => withdraw(row)} aria-label={`إلغاء طلب ${row.offering.course.name}`}>
                    إلغاء الطلب
                  </button>
                )}
                {/* The server decides who may still leave: before the run starts, with nothing recorded. */}
                {row.canWithdraw && <GiveUpSeat row={row} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      <h2 className="card-title" style={{ marginBlockEnd: 'var(--sp-3)' }}>متاحة الآن</h2>
      {runs.isPending ? (
        <Skeleton height={96} />
      ) : runs.isError ? (
        <ErrorState message={apiErrorMessage(runs.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')} onRetry={() => runs.refetch()} />
      ) : runs.data.length === 0 ? (
        <EmptyState title="لا توجد دورات مفتوحة الآن" description="عندما تفتح مؤسستك التسجيل في دورة تظهر هنا." />
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
          {runs.data.map((run) => (
            <li key={run.id} className="card flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
              <span className="ulara-break" style={{ flex: '1 1 14rem' }}>
                <strong>{run.course.name}</strong>
                <span className="text-sm text-muted" style={{ display: 'block' }}>{details(run)}</span>
                {run.full && !run.enrolled && <span className="text-sm" style={{ display: 'block' }}>اكتمل العدد</span>}
              </span>
              {run.enrolled ? (
                <Link to={`/student/courses/${run.id}`} className="btn outline sm">أنت مسجّل، افتح الدورة</Link>
              ) : run.application && waiting(run.application.status) ? (
                <span className="text-sm text-muted">{STATUS_LABEL[run.application.status]}</span>
              ) : run.application?.status === 'REJECTED' ? (
                <span className="text-sm text-muted">{STATUS_LABEL.REJECTED}</span>
              ) : (
                <button type="button" className="btn primary sm" disabled={busy} onClick={() => send(run)} aria-label={`${run.full ? 'الانضمام إلى قائمة انتظار' : 'طلب التسجيل في'} ${run.course.name}`}>
                  {run.full ? 'انضمّ إلى قائمة الانتظار' : 'اطلب التسجيل'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Requests, runs and certificates in one place. Renders nothing without one. */}
      <div style={{ marginBlockStart: 'var(--sp-5)' }}>
        <MyCertificates />
      </div>
    </PageFrame>
  );
}
