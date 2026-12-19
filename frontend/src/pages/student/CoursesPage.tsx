import { useState } from 'react';
import {
  Send,
  BookOpen, ArrowLeft,
} from 'lucide-react';
import {
  SubmitAssignmentModal,
  type SubmitModalAssignment,
} from '../../components/student/SubmitAssignmentModal';
import {
  PageFrame, PageHeader, RowList, RowItem, FilterBar,
} from '../../components/patterns';
/* R359 (A3 · final sweep) — the sheet grammar joins the §B2 kit: the
 * framed section (registration crosses + Latin mono caption + the
 * aside slot), the KpiBand (the dimension-string register replacing
 * the summary line), and the DataSheet (the roster register the admin
 * students exemplar established — the enrolled-course list IS tabular:
 * course · code · teacher · progress). */
import {
  SheetSection, KpiBand, DataSheet, type DataSheetColumn,
} from '../../components/patterns';
import {
  BarCount, CourseBar, StatusChip, EmptyCell, dueChip, dueDays,
  CourseVtLink, courseVtName,
} from '../../components/student';
import { ErrorState, EmptyState } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { courseIcon, ASSIGNMENT_KIND_LABEL } from '../../lib/courseMeta';
import { countAr } from '../../lib/format';
import {
  useMyEnrollments,
  useStudentDashboard,
  useOfferingLectures,
  type MyEnrollment,
  type StudentDashboard,
} from '../../hooks/useResources';
import { formatDate } from '../../utils/numbers';
/* R305-A5 (the reference): the shared student vocabulary + this family's sheet.
 * student.css (global shell import) styles the base page classes; these
 * two carry the reference primitives and the page-scoped refinements. */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-courses.css';
/* R319 (c3-S1): the sheet system — the §B2 component anatomy (loaded
 * by every student page that renders the kit) + this family's own
 * harmonics (thumb-card hairline re-seat, the row progress seat). */
import '../../styles/student/pages.css';
import '../../styles/student/academic-pages.css';
/* r403 (B2 · lane B): the course → course-detail shared element —
   the VT-armed navigation + the scoped ::view-transition pacing. */
import '../../styles/student/course-vt.css';
/* courseIcon + DEFAULT_COURSE_TINT (via courseTint) + the assignment-kind
 * labels live in lib/courseMeta.ts (waves 9-a / 13-15 — this page's former
 * TYPE_LABELS was byte-identical to ASSIGNMENT_KIND_LABEL). */

type AgendaAssignment = StudentDashboard['agenda']['assignments'][number];

/* The submission modal moved to the student component kit
 * (components/student/SubmitAssignmentModal.tsx — the same surface any
 * assignment-bearing page can mount). These re-exports keep the
 * documented test import paths byte-stable (SubmissionModal.test.tsx,
 * r170d-a11y-pins.test.tsx). */
export { SubmitAssignmentModal };
export type { SubmitModalAssignment };

/** Filter buckets mirror the KPI strip semantics (mutually real, counts
 *  derived from data — never invented). */
type CourseFilter = 'all' | 'active' | 'done' | 'attention';

const FILTERS: Array<{ key: CourseFilter; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'active', label: 'قيد التقدّم' },
  { key: 'done', label: 'مكتملة' },
  { key: 'attention', label: 'تحتاج متابعة' },
];

function matchesFilter(e: MyEnrollment, f: CourseFilter): boolean {
  if (f === 'done') return e.progressPct >= 100;
  if (f === 'active') return e.progressPct > 0 && e.progressPct < 100;
  /* r157 (W2-F7 / 6A11): attention = started but stalling —
   * 0 < progressPct < 30. A zero-progress course (enrolled, never
   * opened — most of a new term) is «ابدأ» territory, not an alert,
   * and an empty course can never be the student's fault. Both were
   * previously swept into the flag, drowning the 2-3 genuinely
   * stalled cards the filter exists for. */
  if (f === 'attention') return e.progressPct > 0 && e.progressPct < 30;
  return true;
}

/** Honest relative due date with proper Arabic plurals (not "بعد 2 أيّام"). */
function formatDue(iso: string): string {
  const d = new Date(iso);
  const days = Math.round((d.getTime() - Date.now()) / 86_400_000);
  if (days < 0) return formatDate(d, { dateStyle: 'medium' });
  if (days === 0) return 'اليوم';
  if (days === 1) return 'غداً';
  if (days === 2) return 'بعد يومين';
  if (days <= 10) return `بعد ${days} أيام`;
  return formatDate(d, { dateStyle: 'medium' });
}
/* R319 (c3-S1): the due state rides the §B2 mono StatusChip register
 * now — dueChip(dueDays(iso)) derives the honest Latin label
 * (OVERDUE / DUE TODAY / DUE nD / DUE) from the same whole-day
 * arithmetic formatDue rides; the Arabic prose sentence stays in the
 * row's meta («الموعد …»), the chip is the state. */

/* R359 (final sweep) — the course cell's quiet metadata line: code ·
 * teacher · lecture count. A COMPONENT (not a render closure) because
 * the lecture-count scent rides its own per-offering query (the same
 * cached list the lecture player's prev/next bar reads, so the
 * request is amortized across the visit; fail-soft: no count on
 * error). */
function CourseMetaLine({ e }: { e: MyEnrollment }) {
  const c = e.offering.course;
  const teacher = `د. ${e.offering.teacher.firstName} ${e.offering.teacher.lastName}`;
  const lecturesQ = useOfferingLectures(e.offering.id);
  const lectureCount = lecturesQ.data?.length;
  return (
    <span className="sg-cell-sub">
      <bdi dir="ltr">{c.code}</bdi>
      {' · '}
      {teacher}
      {lectureCount !== undefined && lectureCount > 0 && (
        <>
          {' · '}
          {countAr(lectureCount, ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة'])}
        </>
      )}
      {lectureCount === 0 && <>{' · '}بانتظار محتوى المقرّر</>}
    </span>
  );
}

export default function StudentCoursesPage() {
  const { data, isPending, isError, error, refetch } = useMyEnrollments();
  const dashboard = useStudentDashboard();

  const [submitTarget, setSubmitTarget] = useState<{ assignment: AgendaAssignment; offeringId: string } | null>(null);
  const [filter, setFilter] = useState<CourseFilter>('all');

  const upcoming = dashboard.data?.agenda?.assignments ?? [];

  const counts: Record<CourseFilter, number> = {
    all: data?.length ?? 0,
    active: data?.filter((e) => matchesFilter(e, 'active')).length ?? 0,
    done: data?.filter((e) => matchesFilter(e, 'done')).length ?? 0,
    attention: data?.filter((e) => matchesFilter(e, 'attention')).length ?? 0,
  };
  const filtered = (data ?? []).filter((e) => matchesFilter(e, filter));

  /* r341 D7a — the list's ONE act-now row (the exams list's oex-row-cta
   * grammar): the first still-unfinished course carries the page's one
   * discrete accent verb («تابع/ابدأ»); with nothing left to finish the
   * first row keeps it (an «ابدأ»-able empty course is still THE
   * actionable row). Follows `filtered` so the verb never points at a
   * row the current bucket hides. */
  const actNowId = (filtered.find((e) => e.progressPct < 100) ?? filtered[0])?.id;

  /* R359 (final sweep) — the enrolled-course roster columns (the admin
   * students exemplar's register): the course's identity (the ink
   * glyph well — the API tint retired; identity is the glyph itself,
   * colour stays paper+ink+ONE signal) +
   * title link + the code·teacher·lectures sub-line; the progress as
   * the §B2 CourseBar instrument (mono numerics); and the row's verb
   * — now a REAL link (the table row is not an anchor, so the verb
   * and the title are the row's two scents to the same destination). */
  const columns: DataSheetColumn<MyEnrollment>[] = [
    {
      key: 'course',
      label: 'المقرّر',
      render: (e) => {
        const c = e.offering.course;
        const Cmp = courseIcon(c.code ?? c.name);
        return (
          <span className="flex items-center gap-2">
            <span className="courses-row-icon">
              <Icon icon={Cmp} size={18} />
            </span>
            <span className="sg-cell-stack">
              {/* r403 (B2): the title carries the course's shared-element
                  name — the detail header pairs it — and its activation
                  rides the VT-armed navigation (CourseVtLink). */}
              <CourseVtLink className="sg-cell-title" to={`/student/courses/${e.offering.id}`}>
                <span style={{ viewTransitionName: courseVtName(e.offering.id) }}>{c.name}</span>
              </CourseVtLink>
              <CourseMetaLine e={e} />
            </span>
          </span>
        );
      },
    },
    {
      key: 'progress',
      label: 'التقدّم',
      render: (e) => (
        <CourseBar
          code={e.offering.course.code ?? undefined}
          pct={e.progressPct}
          ariaLabel={`تقدّم مقرّر ${e.offering.course.name}: ${e.progressPct}%`}
        />
      ),
    },
    {
      key: 'go',
      label: '',
      noLabel: true,
      render: (e) => (
        /* r403 (B2): the row's verb is the second scent to the same
           destination — it rides the VT-armed navigation too, so the
           morph always pairs the row's named title either way. */
        <CourseVtLink
          to={`/student/courses/${e.offering.id}`}
          className={
            e.id === actNowId
              ? 'btn accent sm courses-row-go courses-row-go--now'
              : 'btn ghost sm courses-row-go'
          }
        >
          {e.progressPct > 0 ? 'تابع' : 'ابدأ'}
          <Icon icon={ArrowLeft} size={16} />
        </CourseVtLink>
      ),
    },
  ];

  return (
    <div className="r319s-page">
    <PageFrame width="default">
      <PageHeader icon={BookOpen}
        eyebrow="طلاب الجامعة"
        title="مقرّراتي الدراسية"
        description="جميع المقرّرات التي سجّلت فيها هذا الفصل، مع تقدّمك في كل واحد منها."
      />

      {/* R359 (final sweep) — the KPI band: the same counts object the
          old one-line summary read (total · done · active · attention),
          now in the dimension-string register. Every numeral derives
          from the live enrollments payload; pending or failed renders the honest
          «—» empty cell (the band is its own loading mirror). */}
      <KpiBand
        items={[
          {
            label: 'مقرّرات مسجَّلة هذا الفصل',
            value: data?.length ?? 0,
            empty: isPending || isError,
          },
          {
            label: 'مكتملة',
            value: counts.done,
            empty: isPending || isError,
          },
          {
            label: 'قيد التقدّم',
            value: counts.active,
            empty: isPending || isError,
          },
          {
            /* world layer — the label shortened to the KPI register's
               one-line seat (the 17-char form clipped to «بحاجة إلى …»
               inside the card at every band; the reviewer census catch). */
            label: 'تحتاج متابعة',
            value: counts.attention,
            empty: isPending || isError,
          },
        ]}
      />

      {(data?.length ?? 0) > 1 && (
        <FilterBar
          filters={
            <div className="courses-filter courses-filter--enrollments" role="group" aria-label="تصفية المقرّرات حسب الحالة">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`pill${filter === f.key ? ' on' : ''}`}
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(f.key)}
                >
                  <span className="courses-filter-label">{f.label}</span>
                  <span className="courses-filter-count" aria-hidden>{counts[f.key]}</span>
                </button>
              ))}
            </div>
          }
        />
      )}

      {/* R359 (final sweep) — the roster sheet: pad=none (the table IS
          the body). Loading, error and both empty registers (the
          no-enrollments door + the empty filter bucket) live INSIDE
          the framed section. */}
      <SheetSection index="01" title="مقرّراتك" pad="none">
        {isError && (
          <div className="sg-pad-in">
            <ErrorState error={error} onRetry={() => refetch()} />
          </div>
        )}
        {!isError && !data?.length && !isPending && (
          <div className="sg-pad-in">
            <EmptyState illustration="empty-courses" icon={BookOpen} title="لم تسجّل في أي مقرّر بعد" description="تواصل مع المسجل العام لإكمال تسجيل مقرّرات الفصل. ستظهر هنا فور اعتمادها." />
          </div>
        )}
        {!isError && ((data?.length ?? 0) > 0 || isPending) && (
          <DataSheet
            caption="قائمة المقرّرات المسجّلة"
            columns={columns}
            rows={filtered}
            loading={isPending}
            empty={(
              /* R319 (c3-S1): the empty filter bucket is the sheet's
                 reserved-but-empty region — the hatched EmptyCell. */
              <EmptyCell
                label="لا توجد مقرّرات في هذا التصنيف"
                note="جرّب تصنيفاً آخر من الأزرار أعلاه لعرض مقرّراتك."
              />
            )}
          />
        )}
      </SheetSection>

      <SheetSection
        index="02"
        title="الواجبات القادمة"
        pad="none"
        aside={
          !dashboard.isPending && !dashboard.isError && upcoming.length > 0 ? (
            <BarCount
              n={upcoming.length}
              srLabel={countAr(upcoming.length, ['واجب واحد قادم', 'واجبان قادمان', 'واجبات قادمة', 'واجباً قادماً'])}
            />
          ) : undefined
        }
      >
        {dashboard.isPending ? (
          <div className="sg-pad-in" aria-busy="true" aria-live="polite">
            {/* r173a: the shape-matched mirror — one skeleton owner for
                the agenda region, inside the framed body. */}
            {[0, 1].map((i) => (
              <div className="pf-row" key={i} aria-hidden>
                <div className="pf-row-line">
                  <div className="pf-row-main">
                    <span className="pat-skeleton" style={{ display: 'inline-block', inlineSize: '45%', blockSize: '0.9em' }} />
                    <span className="pat-skeleton" style={{ display: 'inline-block', inlineSize: '60%', blockSize: '0.7em' }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : dashboard.isError ? (
          <div className="sg-pad-in">
            <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
          </div>
        ) : !upcoming.length ? (
          <div className="sg-pad-in">
            {/* R319 (c3-S1): the empty agenda is the hatched EmptyCell —
                the sheet's reserved-but-empty region. */}
            <EmptyCell
              label="لا توجد واجبات قادمة"
              note="ستظهر هنا الواجبات المستحقة فور إضافتها من أساتذة مقرّراتك."
            />
          </div>
        ) : (
          /* The agenda is a feed, not a ledger — the RowList stays
             (r319 §B2 rows), now inside the framed section. */
          <RowList aria-label="قائمة الواجبات القادمة">
            {upcoming.map((a) => {
              /* R319 (c3-S1): dueChip + dueDays — the SAME honest
                 whole-day arithmetic, now in the §B2 mono register. */
              const due = dueChip(dueDays(a.dueAt));
              return (
                <RowItem
                  key={a.id}
                  leading={<Icon icon={Send} size={16} className="text-subtle" />}
                  title={<>{ASSIGNMENT_KIND_LABEL[a.type] ?? a.type}: {a.title}</>}
                  meta={<>{a.courseName} · الموعد {formatDue(a.dueAt)}</>}
                  trailing={
                    <>
                      {/* R319 (c3-S1): the due state as the §B2 mono chip
                          (square, hairline, Latin) — the one emphasized
                          control stays the تسليم action. */}
                      <StatusChip label={due.label} tone={due.tone} />
                      {a.offeringId && (
                        <button
                          type="button"
                          className="btn outline sm"
                          onClick={() => setSubmitTarget({ assignment: a, offeringId: a.offeringId })}
                        >
                          <Icon icon={Send} size={16} /> تسليم
                        </button>
                      )}
                    </>
                  }
                />
              );
            })}
          </RowList>
        )}
      </SheetSection>

      {submitTarget && (
        <SubmitAssignmentModal
          key={`${submitTarget.offeringId}:${submitTarget.assignment.id}`}
          assignment={submitTarget.assignment}
          offeringId={submitTarget.offeringId}
          onClose={() => setSubmitTarget(null)}
        />
      )}

    </PageFrame>
    </div>
  );
}
