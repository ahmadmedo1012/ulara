/** /admin/run-report — a training provider's runs across its courses, with attendance. */
import { useTenantWords } from '../../hooks/useTenantWords';
import { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { CourseRunsModal } from '../../components/institutional/CourseRunsModal';
import { EmptyState, ErrorState, ListSkeleton } from '../../components/primitives/States';
import { PageFrame, PageHeader } from '../../components/patterns';
import { useRunReport, type RunReportRow } from '../../hooks/resources/provider';
import { apiErrorMessage } from '../../hooks/useResources';
import { formatDateAr } from '../../lib/format';
import { RUN_STATUS_LABEL } from '../../lib/offering-run';
import { TablePaginationFooter } from './TablePaginationFooter';

function Run({ run, onOpen }: { run: RunReportRow; onOpen: () => void }) {
  const a = run.attendance;
  const dates = [run.startsAt, run.endsAt].filter(Boolean).map((d) => formatDateAr(d)).join(' – ');
  return (
    <li className="card" style={{ display: 'grid', justifyItems: 'start', gap: 'var(--sp-3)' }}>
      <span className="ulara-break">
        <strong>{run.course.name} · {run.term}</strong>
        <span className="text-sm text-muted" style={{ display: 'block' }}>
          {[run.runStatus ? RUN_STATUS_LABEL[run.runStatus] : null, dates, run.teacher].filter(Boolean).join(' · ')}
        </span>
        <span className="text-sm text-muted" style={{ display: 'block' }}>
          المتدرّبون {run.enrolled} من {run.capacity} · الجلسات {run.sessions} · رُصد منها {run.rollsTaken}
        </span>
        <span className="text-sm" style={{ display: 'block' }}>
          {a.ratePct === null
            ? 'لا توجد نسبة حضور بعد'
            : (
              <>
                حضور الجلسات المجدولة <bdi dir="ltr">{a.ratePct}%</bdi> · غياب {a.absent} · تأخّر {a.late} · بلا رصد {a.unmarked}
              </>
            )}
        </span>
      </span>
      <button type="button" className="btn ghost sm" onClick={onOpen} aria-label={`إدارة دفعات ${run.course.name}`}>
        إدارة الدفعات
      </button>
    </li>
  );
}

export default function AdminRunReportPage() {
  const words = useTenantWords();
  const [page, setPage] = useState(1);
  const report = useRunReport(page);
  const [course, setCourse] = useState<RunReportRow['course'] | null>(null);
  const meta = report.data?.meta;
  return (
    <PageFrame width="default">
      <PageHeader
        icon={ClipboardList}
        eyebrow="إدارة المؤسسة"
        title="الدفعات والحضور"
        keepDescription
        description="النسبة للجلسات المجدولة التي رُصد حضورها: التأخّر نصف حضور، وغير المرصود غياب، والغياب بعذر مستبعد منها، بخلاف نسبة الشهادة التي تحسبه غيابًا."
        breadcrumbs={[{ label: words.provider ? 'إدارة الدورات' : 'إدارة المقرّرات', to: '/admin/courses' }, { label: 'الدفعات والحضور' }]}
      />
      {report.isPending ? (
        <ListSkeleton rows={4} />
      ) : report.isError ? (
        // The server's own words: a non-provider is told why here.
        <ErrorState message={apiErrorMessage(report.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')} onRetry={() => report.refetch()} />
      ) : report.data.data.length === 0 ? (
        <EmptyState title="لا دفعات بعد" description={words.provider ? 'افتح دفعة من صفحة الدورات لتظهر هنا.' : 'افتح دفعة من صفحة المقرّرات لتظهر هنا.'} />
      ) : (
        <>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            {report.data.data.map((run) => (
              <Run key={run.id} run={run} onOpen={() => setCourse(run.course)} />
            ))}
          </ul>
          {meta && meta.totalPages > 1 && (
            <TablePaginationFooter
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              unit={['دفعة واحدة', 'دفعتان', 'دفعات', 'دفعةً']}
              onPage={setPage}
            />
          )}
        </>
      )}
      <CourseRunsModal course={course} onClose={() => setCourse(null)} />
    </PageFrame>
  );
}
