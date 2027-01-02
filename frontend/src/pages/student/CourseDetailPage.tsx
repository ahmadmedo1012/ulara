import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Play, FileText,
  CheckCircle2, ChevronRight, Presentation, Video, FileArchive, Image,
  type LucideIcon, NotebookText
} from 'lucide-react';
import { Badge, ProgressBar } from '../../components/primitives';
import { ErrorState, Skeleton, ListSkeleton } from '../../components/primitives/States';
import {
  PageFrame, PageHeader, FilterBar,
} from '../../components/patterns';
/* R359 (A3 · final sweep) — the sheet grammar joins the §B2 kit: the
 * framed section (registration crosses + Latin mono caption + the
 * aside slot), the KpiBand (the dimension-string register replacing
 * the StatLine), and the DataSheet (the ledger register) for the
 * tabular regions (the curriculum + the assignments ledger). */
import {
  SheetSection, KpiBand, DataSheet, type DataSheetColumn,
} from '../../components/patterns';
import {
  BarCount, CourseBar, StatusChip, EmptyCell, dueChip, dueDays,
  useCourseVtTitle, LectureVtLink, lectureVtName,
} from '../../components/student';
import { RunTimetable } from '../../components/student/RunTimetable';
import { useReducedMotion } from '../../components/motion';
import { Icon } from '../../components/Icon';
import { useOfferingFull, useMyAttendance, selectNextLecture, pendingCheckpoints, type MyAttendanceSession } from '../../hooks/useResources';
import { useEntityPageTitle } from '../../components/layout/AppShell';
import { materialHref } from '../../lib/materialHref';
import { countAr, formatDateAr, WEEKDAY_NAMES_AR } from '../../lib/format';
import { ATTENDANCE_LABELS } from '../../lib/institutional/labels';
import { formatInt, formatPctValue } from '../../utils/numbers';
import { courseTint, ASSIGNMENT_KIND_LABEL, MATERIAL_TYPE_LABEL, type AssignmentKind, type MaterialType } from '../../lib/courseMeta';
/* R305-A5 (the reference): the shared student vocabulary + this family's sheet. */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-courses.css';
import '../../styles/student/course-workspace.css';
/* R319 (c3-S1): the sheet system — the §B2 component anatomy + this
 * family's own harmonics (r319-student-pages.css). */
import '../../styles/student/pages.css';
import '../../styles/student/academic-pages.css';
/* r403 (B2 · lane B): the course → course-detail shared element —
   the destination side of the named pair + its scoped VT CSS. */
import '../../styles/student/course-vt.css';
import { useTenantWords } from '../../hooks/useTenantWords';

/* courseIcon + DEFAULT_COURSE_TINT (via courseTint) + the assignment-kind
 * labels live in lib/courseMeta.ts; countAr, formatDateAr + WEEKDAY_NAMES_AR
 * live in lib/format.ts (waves 9-a / 13-15). */


function fmtDuration(sec: number) {
  const m = Math.round(sec / 60);
  return `${m}د`;
}

/* r173a (the courses page's bucket semantics) — the assignment row's
   honest due state. R319 (c3-S1): the label voice moved to the §B2 mono
   StatusChip register (dueChip + dueDays — the same whole-day arithmetic
   formatDue rides); the color map below is retired with the r305 badge. */

/* R304 — the curriculum filter: the same pill language the courses and
 * matrix pages speak, over the page's real lecture states. Pure
 * client-side filtering of the already-loaded list. */
type LectureFilter = 'all' | 'open' | 'done';
const LECTURE_FILTERS: Array<{ key: LectureFilter; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'open', label: 'لم تكتمل' },
  { key: 'done', label: 'مكتملة' },
];
function lectureBucket(lec: { watchEvents?: Array<{ completed: boolean }>; answeredCheckpoints?: number; _count: { checkpoints: number } }): 'open' | 'done' {
  const we = lec.watchEvents?.[0];
  const pending = (lec._count.checkpoints ?? 0) - (lec.answeredCheckpoints ?? 0);
  return we?.completed && pending <= 0 ? 'done' : 'open';
}

/* r157 (W2-F7 / audit 6A13): per-format material icons — every row
 * wore the same FileText glyph, so a 50MB lecture recording and a
 * 2-slide handout were visually identical in a list the student
 * scans by format. PPT→Presentation, VIDEO→Video, ZIP→FileArchive,
 * IMAGE→Image; the document formats (PDF/DOC/OTHER) stay FileText.
 * Unknown types (schema drift) fall back to FileText. */
const MATERIAL_TYPE_ICON: Record<MaterialType, LucideIcon> = {
  PPT: Presentation,
  VIDEO: Video,
  ZIP: FileArchive,
  IMAGE: Image,
  PDF: FileText,
  DOC: FileText,
  OTHER: FileText,
};

/* fmtDate (short ar-LY date) is lib/format.formatDateAr (13-15 fold).
 * The weekday names + assignment-kind labels are imported above. */
/** Reads a --motion-duration-* token (ms) so JS-driven animation timing
 *  stays on the design scale — guardrail #1 applies to TSX too. */
function motionTokenMs(name: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

/** Curriculum progress count-up (the authored moment of this page).
 *  Instant when prefers-reduced-motion is set (guardrail #6). */
function useCountUp(target: number): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);
  const raf = useRef<number>(0);

  useEffect(() => {
    if (reduced || target <= 0) {
      setValue(target);
      return;
    }
    const duration = motionTokenMs('--motion-duration-stat', 700);
    const startedAt = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / duration);
      // exponential ease-out — the JS counterpart of --motion-ease-decelerate
      setValue(Math.round((1 - Math.pow(2, -10 * t)) * target));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, reduced]);

  return value;
}

/* Keep the course header's landmarks in the pending geometry, without
 * mounting a pretend title, breadcrumb link or course action. */
function CourseHeaderPlaceholder() {
  return (
    <div className="pf-page-header course-header-placeholder" aria-hidden="true">
      <div className="pf-breadcrumbs">
        <ol><li><span className="course-header-line" /></li><li><span className="course-header-line" /></li></ol>
      </div>
      <div className="pf-page-header-main">
        <span className="page-glyph icon-container icon-container--lg icon-chip icon-duo course-header-glyph" />
        <div className="pf-page-header-text">
          <p className="pf-eyebrow"><span className="course-header-line" /></p>
          <div className="pf-page-title">
            <span className="course-header-line" />
            <span className="course-header-line" />
          </div>
          <p className="pf-page-desc keep-phone"><span className="course-header-line" /><span className="course-header-line" /></p>
          <div className="pf-page-meta"><span className="course-header-line" /></div>
        </div>
      </div>
    </div>
  );
}

export default function CourseDetailPage() {
  const words = useTenantWords();
  const { offeringId } = useParams<{ offeringId: string }>();
  /* r403 (B2): the destination side of the course shared-element pair
     — tags the rendered header title (see useCourseVtTitle). */
  const vtTitleRef = useCourseVtTitle(offeringId);
  const { key: routeKey } = useLocation();
  const { data, isPending, isFetching, isError, error, refetch } = useOfferingFull(offeringId);
  /* The student's own roll-call rows; its own query, so it never holds the page. */
  const attendance = useMyAttendance(offeringId);
  const recoveryFocus = useRef<AbortController | null>(null);
  useEffect(() => () => {
    recoveryFocus.current?.abort();
    recoveryFocus.current = null;
  }, [offeringId, routeKey]);

  const retryDetails = (event: MouseEvent<HTMLButtonElement>) => {
    recoveryFocus.current?.abort();
    recoveryFocus.current = null;
    // Pointer activation keeps the browser's ordinary focus/scroll behavior.
    if (event.detail === 0 && event.currentTarget === document.activeElement) {
      const handoff = new AbortController();
      recoveryFocus.current = handoff;
      const cancel = () => {
        if (recoveryFocus.current === handoff) recoveryFocus.current = null;
        handoff.abort();
      };
      const options = { capture: true, passive: true, signal: handoff.signal };
      // A real Tab can leave BODY focused until the next Tab. Honor input
      // during the pending request even when the active node has not moved.
      for (const type of ['keydown', 'pointerdown', 'touchstart', 'wheel', 'focusin']) {
        document.addEventListener(type, cancel, options);
      }
      window.addEventListener('blur', cancel, { signal: handoff.signal });
    }
    void refetch();
  };

  useEffect(() => {
    const handoff = recoveryFocus.current;
    if (!handoff || isFetching || isPending) return;
    recoveryFocus.current = null;
    handoff.abort();
    if (isError || data?.id !== offeringId || document.activeElement !== document.body) return;
    const title = vtTitleRef.current?.querySelector<HTMLElement>('h1');
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    const rect = title.getBoundingClientRect();
    const scrollport = title.closest('.content')?.getBoundingClientRect();
    if (scrollport && (rect.top < scrollport.top || rect.bottom > scrollport.bottom)) {
      const block = rect.height > scrollport.height ? 'start' : 'center';
      title.scrollIntoView({ block, inline: 'nearest', behavior: 'instant' });
    }
  }, [data, isError, isFetching, isPending, offeringId, vtTitleRef]);
  // r183-B6 (A4 P3-4): the tab names the COURSE, not the pattern —
  // null while pending leaves the shell's «تفاصيل المقرّر» in place.
  useEntityPageTitle(data?.course.name ?? null);

  // R304: the curriculum filter — client-side over the loaded lectures.
  const [lecFilter, setLecFilter] = useState<LectureFilter>('all');

  // Derived BEFORE the early returns so the count-up hook (useState /
  // useEffect / useReducedMotion inside) keeps a stable order across the
  // pending → data transition (the LabsPage audit P2 crash pattern).
  const watchedCount = data?.lectures.filter((l) => l.watchEvents?.[0]?.completed).length ?? 0;
  const lecProgress = data?.lectures.length
    ? Math.round((watchedCount / data.lectures.length) * 100)
    : 0;
  const progressValue = useCountUp(lecProgress);

  if (isPending) {
    return (
      <div className="r319s-page student-course-workspace">
      <PageFrame width="default">
        <div className="sr-only" role="status">{words.provider ? 'جارٍ تحميل تفاصيل الدورة' : 'جارٍ تحميل تفاصيل المقرّر'}</div>
        <CourseHeaderPlaceholder />
        {/* Same rail edge and spacing; the actions depend on actual curriculum data. */}
        <div
          className="course-continue r305s-next r305c-continue flex flex-wrap items-center justify-between gap-4"
          style={{ padding: 'var(--sp-4) var(--sp-5)' }}
          aria-busy="true"
          aria-hidden="true"
        >
          <div className="course-continue-progress flex flex-col gap-2" style={{ flex: '1 1 260px' }}>
            <Skeleton width="55%" height={20} />
            <Skeleton width={220} height={8} rounded="var(--r-full)" />
          </div>
        </div>
        <div aria-hidden="true"><ListSkeleton rows={3} /></div>
      </PageFrame>
      </div>
    );
  }
  if (isError || !data) {
    // Page chrome + way back (audit 0-d P2 — the bare ErrorState had
    // no page wrapper and no route back to the courses list).
    return (
      <div className="r319s-page student-course-workspace">
      <PageFrame width="default">
        <Link to="/student/courses" className="btn ghost sm" style={{ alignSelf: 'flex-start' }}>
          <Icon icon={ChevronRight} size={16} />
          {words.provider ? 'العودة إلى دوراتي' : 'العودة إلى مقرراتي'}
        </Link>
        <ErrorState error={error} onRetry={retryDetails} />
      </PageFrame>
      </div>
    );
  }

  // Course-level identity tint from the API. It is NOT a college accent
  // (the gateCollegeAccent machinery governs college-identity surfaces
  // only) — contrast is guaranteed by construction: the tint is consumed
  // exclusively as color-mix washes over var(--surface) with --text ink.
  const tint = courseTint(data.course.themeColor);

  /* r164d (course flow): the FIRST unfinished lecture — watch open OR
   * checkpoints pending (r155a caps attempts, an unanswered checkpoint
   * stays an open loop). Pure selection lives in hooks/resources/
   * learning.ts; the same object reference rides both the hero «التالي»
   * CTA and the highlighted row below (indexOf by identity). */
  const nextLec = selectNextLecture(data.lectures);
  const nextLecIdx = nextLec ? data.lectures.indexOf(nextLec) : -1;
  const nextPending = nextLec ? pendingCheckpoints(nextLec) : 0;

  // R304 — filter buckets counted from the real payload; the filter bar
  // only mounts when the curriculum is long enough to need it (a
  // 3-lecture course filters itself by existing).
  const doneCount = data.lectures.filter((l) => lectureBucket(l) === 'done').length;
  const openCount = data.lectures.length - doneCount;
  const filteredLectures = lecFilter === 'all'
    ? data.lectures
    : data.lectures.filter((l) => lectureBucket(l) === lecFilter);

  /* R359 (final sweep) — the curriculum ledger columns (the roster
   * register): the lecture's title IS the link (the ResearchHitRow
   * precedent — the row is data, the title is the way in), the quiet
   * meta line carries duration · chapters · checkpoints, the progress
   * rides the §B2 CourseBar (the honest zero-tick on an unopened
   * lecture included), and the state words ride the flat sg-flag. */
  const lectureColumns: DataSheetColumn<NonNullable<typeof data>['lectures'][number]>[] = [
    {
      key: 'lecture',
      label: 'المحاضرة',
      render: (lec) => {
        /* r405 W2 — the lecture title rides the LECTURE shared-element
         * pair — the player band's h1 answers the same name, so the row
         * morphs into the player title (and back). The ONE exception:
         * the next-lecture row cedes its name to the continue strip's
         * CTA (two live elements can never share one name — the UA
         * aborts the whole transition on a duplicate). */
        const vtName = data.lectures.indexOf(lec) === nextLecIdx
          ? undefined
          : lectureVtName(lec.id);
        return (
          <span className="sg-cell-stack">
            <LectureVtLink className="sg-cell-title" to={`/student/lectures/${lec.id}`}>
              <span style={vtName ? { viewTransitionName: vtName } : undefined}>
                المحاضرة{'\u00A0'}<bdi>{formatInt(lec.ordinal)}</bdi>{'\u00A0—\u00A0'}
                {lec.title}
              </span>
            </LectureVtLink>
          <span className="sg-cell-sub">
            <bdi dir="ltr">{fmtDuration(lec.durationSec)}</bdi>
            {' · '}
            {countAr(lec._count.chapters, ['فصل واحد', 'فصلان', 'فصول', 'فصلاً'])}
            {' · '}
            {countAr(lec._count.checkpoints, ['نقطة تفاعل واحدة', 'نقطتا تفاعل', 'نقاط تفاعل', 'نقطة تفاعل'])}
          </span>
        </span>
        );
      },
    },
    {
      key: 'progress',
      label: 'التقدّم',
      render: (lec) => {
        const we = lec.watchEvents?.[0];
        const watchedPct = we && we.totalSec > 0 ? Math.round((we.watchedSec / we.totalSec) * 100) : 0;
        return (
          /* r157 (W2-F7): named per-lecture bar — every progressbar on
             the page needs its own accessible name. The §B2 CourseBar
             (hairline + end-tick + mono %) renders on EVERY row now:
             the honest 0% tick on an unopened lecture (the r173a
             zero-mark contract) and the full bar on a completed one. */
          <CourseBar
            pct={watchedPct}
            ariaLabel={`تقدّم المحاضرة ${lec.ordinal}`}
          />
        );
      },
    },
    {
      key: 'status',
      label: 'الحالة',
      render: (lec) => {
        const we = lec.watchEvents?.[0];
        const completed = we?.completed ?? false;
        // r164d: checkpoints still open on this row (watch may be
        // complete while answers are not — surfaced as the flat flag).
        const rowPending = pendingCheckpoints(lec);
        const isNext = data.lectures.indexOf(lec) === nextLecIdx;
        return (
          <span className="flex flex-wrap items-center gap-1">
            {completed && <span className="sg-flag" data-tone="positive">مكتملة</span>}
            {rowPending > 0 && <span className="sg-flag">نقاط تفاعل متبقية</span>}
            {isNext && <span className="sg-flag" data-tone="signal">تابع من هنا</span>}
            {!completed && rowPending === 0 && !isNext && <span className="text-subtle">—</span>}
          </span>
        );
      },
    },
  ];

  /* R359 (final sweep) — the assignments ledger: title + kind, the
   * weight in the mono numeric register, the due date, and the §B2
   * due chip (dueChip + dueDays — the same whole-day arithmetic). */
  const assignmentColumns: DataSheetColumn<NonNullable<typeof data>['assignments'][number]>[] = [
    {
      key: 'title',
      label: 'الواجب',
      render: (a) => (
        <span className="sg-cell-stack">
          <span className="sg-cell-title">{a.title}</span>
          <span className="sg-cell-sub">{ASSIGNMENT_KIND_LABEL[a.type as AssignmentKind] ?? a.type}</span>
        </span>
      ),
    },
    {
      key: 'weight',
      label: 'الوزن',
      numeric: true,
      render: (a) => <>{formatPctValue(a.weight, 0)}</>,
    },
    {
      key: 'due',
      label: 'آخر موعد',
      mono: true,
      render: (a) => <bdi>{formatDateAr(a.dueAt)}</bdi>,
    },
    {
      key: 'state',
      label: 'الحالة',
      render: (a) => {
        const due = dueChip(dueDays(a.dueAt));
        return <StatusChip label={due.label} tone={due.tone} />;
      },
    },
  ];

  /* الحضور — the roll-call summary from the caller's own records: the
   * teacher roster's ratio (backend lib/risk.ts attendancePct):
   * (PRESENT + 0.5·LATE) / (sessions − EXCUSED). A session with no record
   * for this student counts as absence (STATE.md attendance rule). The
   * dashboard KPI still counts marked sessions only. Nothing countable ⇒
   * «—», never a fabricated 100%. */
  const attendanceSessions: MyAttendanceSession[] = attendance.data ?? [];
  const attendanceCounts = { present: 0, late: 0, absent: 0, excused: 0 };
  for (const s of attendanceSessions) {
    for (const r of s.records) {
      if (r.status === 'PRESENT') attendanceCounts.present += 1;
      else if (r.status === 'LATE') attendanceCounts.late += 1;
      else if (r.status === 'ABSENT') attendanceCounts.absent += 1;
      else if (r.status === 'EXCUSED') attendanceCounts.excused += 1;
    }
  }
  const attendanceUnmarked = attendanceSessions.filter((s) => s.records.length === 0).length;
  const attendanceDenominator = attendanceSessions.length - attendanceCounts.excused;
  const attendancePct = attendanceDenominator === 0
    ? null
    : Math.round(((attendanceCounts.present + 0.5 * attendanceCounts.late) / attendanceDenominator) * 100);
  const attendancePctTone = attendancePct === null
    ? 'quiet'
    : attendancePct >= 80 ? 'positive' : attendancePct >= 60 ? 'signal' : 'danger';
  const attendanceStatusTone: Record<'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED', string> = {
    PRESENT: 'positive', LATE: 'signal', ABSENT: 'danger', EXCUSED: 'quiet',
  };

  return (
    <div className="r319s-page student-course-workspace">
    <PageFrame width="default">
      {/* r403 (B2): the display:contents wrapper holds the ref the VT
          title hook reads — the header's own h1 carries the offering's
          shared-element name (useCourseVtTitle), pairing the clicked
          course card's tag. Inert without a transition. */}
      <div ref={vtTitleRef} style={{ display: 'contents' }}>
      <PageHeader icon={NotebookText}
        eyebrow={words.learning}
        title={data.course.name}
        breadcrumbs={[
          { label: words.provider ? 'دوراتي' : 'مقرّراتي الدراسية', to: '/student/courses' },
          { label: data.course.name },
        ]}
        keepDescription description={
          <>
            {words.title}{data.teacher.firstName} {data.teacher.lastName} ·{' '}
            {!words.provider && `${countAr(data.course.credits, ['ساعة معتمدة واحدة', 'ساعتان معتمدتان', 'ساعات معتمدة', 'ساعة معتمدة'])} · `}<span style={{ whiteSpace: 'nowrap' }}>الفصل <bdi>{data.term}</bdi></span>
          </>
        }
        meta={<><Badge><bdi className="font-mono">{data.course.code}</bdi></Badge>{!words.provider && data.course.department && <> · {data.course.department.name}</>}</>}
      />
      </div>

      {/* The continue strip — one unmistakable next action (the
          Coursera/edX course-home rule). Progress rides beside it.
          R305 (the reference): the strip is THE page's one-action rail — the
          foundation .r305s-next copper edge + accent wash replace the
          tinted hero band (the course tint survives in the progress
          fill and the curriculum rows below), and an .r305s-eyebrow
          micro-label classifies the moment: the next step, the done
          state, or the plan for an empty curriculum.
          r365 (4-a): the strip's two-column anatomy (progress · next
          CTA) re-seats on the shared flex utilities + token padding —
          the .course-continue layout rules the r305 sheet carried are
          comment-only on this tree, so the strip rendered as stacked
          blocks flush against the rail's edge. */}
      <div
        className="course-continue r305s-next r305c-continue flex flex-wrap items-center justify-between gap-4"
        style={{ '--course-tint': tint, padding: 'var(--sp-4) var(--sp-5)' } as CSSProperties}
      >
        <div className="course-continue-progress flex flex-col gap-2" style={{ flex: '1 1 260px' }}>
          <p className="r305s-eyebrow">
            {nextLec ? 'الخطوة التالية' : data.lectures.length > 0 ? 'اكتمل المنهج' : 'خطة المنهج'}
          </p>
          <div className="course-hero-progress-head flex items-center justify-between gap-2">
            <span className="course-hero-progress-label text-sm text-muted">تقدّمك في المنهج</span>
            <span className="course-hero-progress-value font-mono">{formatPctValue(progressValue, 0)}</span>
          </div>
          {/* world layer — the fill rides the contract amber (the ONE
              progress voice); the course tint keeps the icon wells. The
              raw API hue painted a purple bar over the wash (the
              reviewer census catch) and the tinted strip read muddy
              brown-purple in dark. */}
          {/* r421f (F4): the fill rides the counting value (`progressValue`)
              so the bar and the % readout move as one instrument — it
              previously froze at the final `lecProgress` while the number
              still counted up. Same rAF count-up, instant under reduced
              motion (useCountUp guards it). */}
          <ProgressBar value={progressValue} color="var(--terminal-focus)" showValue={false} ariaLabel={words.provider ? 'نسبة إكمال محاضرات الدورة' : 'نسبة إكمال محاضرات المقرر'} />
          <div className="course-hero-progress-note text-sm text-muted">
            {countAr(watchedCount, ['محاضرة مكتملة', 'محاضرتان مكتملتان', 'محاضرات مكتملة', 'محاضرة مكتملة'])} من {data.lectures.length}
          </div>
        </div>
        {/* r164d (course flow): THE primary «التالي» CTA — jumps
            straight to the first unfinished lecture; when nothing is
            left, the honest done state replaces the button (no dead
            CTA). */}
        {nextLec ? (
          <div className="course-continue-next flex flex-col items-start gap-1">
            {/* r405 W2: the ONE primary CTA rides the lecture shared-element
                pair — the strip's destination is the player band. */}
            <LectureVtLink to={`/student/lectures/${nextLec.id}`} className="btn primary" title={nextLec.title}>
              <Icon icon={Play} size={16} />
              <span style={{ viewTransitionName: lectureVtName(nextLec.id) }}>
                التالي: المحاضرة <bdi>{nextLec.ordinal}</bdi>
              </span>
              {/* world layer — the trailing chevron retires: the play glyph
                  + the verb carry the affordance (one directional glyph per
                  control; the round-2 reviewer census read the pair as
                  competing signals). */}
            </LectureVtLink>
            <div
              className="course-hero-progress-note text-sm text-muted"
              style={nextPending > 0
                ? { color: 'var(--warning-ink)' }
                : { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              title={nextLec.title}
            >
              {nextPending > 0
                ? `تبقى نقاط تفاعل لم تُجب (${nextPending})`
                : nextLec.title}
            </div>
          </div>
        ) : data.lectures.length > 0 ? (
          /* R359 (colour law): the done badge joins the flat hairline
             flag register — words + tone ink, no tinted pill. */
          <span className="sg-flag" data-tone="positive">
            <Icon icon={CheckCircle2} size={16} aria-hidden="true" />
            {words.provider ? 'أنهيت محاضرات الدورة' : 'أنهيت محاضرات المقرّر'}
          </span>
        ) : null}
      </div>

      <nav className="course-work-links" aria-label={words.provider ? 'أقسام الدورة' : 'أقسام المقرّر'}>
        <a href="#course-lectures" className="btn ghost sm">المحاضرات</a>
        <a href="#course-materials" className="btn ghost sm">المواد المرفقة</a>
        <a href="#course-schedule" className="btn ghost sm">الجدول الأسبوعي</a>
        <a href="#course-assignments" className="btn ghost sm">الواجبات</a>
      </nav>

      {/* R359 (final sweep) — the course's own facts as ONE KpiBand in
          the framed sheet (the r221 stat line joins the dimension-string
          register). Every numeral derives from the live /full payload. */}
      <SheetSection title={words.provider ? 'مؤشرات الدورة' : 'مؤشرات المقرّر'} pad="none">
        <KpiBand
          items={[
            {
              label: 'المحاضرات',
              value: data.lectures.length,
              delta: countAr(watchedCount, ['واحدة مكتملة', 'مكتملتان', 'مكتملة', 'مكتملة']),
            },
            {
              label: 'المواد المرفقة',
              value: data.materials.length,
              delta: countAr(data.materials.length, ['ملف واحد متاح', 'ملفان متاحان', 'ملفات متاحة', 'ملفاً متاحاً']),
            },
            {
              label: 'الواجبات',
              value: data.assignments.length,
              delta: words.provider ? 'هذه الدفعة' : 'هذا الفصل',
            },
            {
              label: (words.provider ? 'المتدرّبون' : 'الطلاب المسجَّلون'),
              value: data._count.enrollments,
            },
          ]}
        />
      </SheetSection>

      {/* Lectures — the curriculum ledger. heading="h2" (PP-X2 / audit
          P3-24): SR heading navigation can jump between the page's
          sections instead of meeting a single H1 + anonymous card
          titles. R359 (final sweep): the section joins the framed sheet
          grammar — the watched/total ratio rides the head's aside slot
          (mono for sighted readers; the counted Arabic phrase stays for
          assistive tech). */}
      <section id="course-lectures" aria-label={words.provider ? 'محاضرات الدورة' : 'محاضرات المقرر'} className="course-lectures">
        <SheetSection
          title="المحاضرات"
          pad="none"
          aside={
            data.lectures.length > 0 ? (
              <span>
                <bdi className="r319s-mono r319s-count" dir="ltr" aria-hidden="true">
                  {formatInt(watchedCount)}/{formatInt(data.lectures.length)}
                </bdi>
                <span className="sr-only">
                  أكملت {countAr(watchedCount, ['محاضرة واحدة', 'محاضرتين', 'محاضرات', 'محاضرة'])} من {countAr(data.lectures.length, ['محاضرة واحدة', 'محاضرتين', 'محاضرات', 'محاضرة'])}
                </span>
              </span>
            ) : undefined
          }
        >
          {!data.lectures.length ? (
            <div className="sg-pad-in">
              <EmptyCell
                label="لم تُرفع محاضرات بعد"
                note={words.provider ? 'سيقوم المدرّب بإضافة المحاضرات تباعاً مع تقدّم الدورة.' : 'سيقوم الأستاذ بإضافة المحاضرات تباعاً مع تقدّم الفصل.'}
              />
            </div>
          ) : (
            <>
              {data.lectures.length > 3 && (
                <div className="sg-pad-in">
                  <FilterBar
                    filters={
                      <div className="courses-filter" role="group" aria-label="تصفية المحاضرات حسب الحالة">
                        {LECTURE_FILTERS.map((f) => {
                          const n = f.key === 'all' ? data.lectures.length : f.key === 'done' ? doneCount : openCount;
                          return (
                            <button
                              key={f.key}
                              type="button"
                              className={`pill${lecFilter === f.key ? ' on' : ''}`}
                              aria-pressed={lecFilter === f.key}
                              onClick={() => setLecFilter(f.key)}
                            >
                              {f.label}
                              <span className="courses-filter-count" aria-hidden>{formatInt(n)}</span>
                            </button>
                          );
                        })}
                      </div>
                    }
                  />
                </div>
              )}
              {filteredLectures.length === 0 ? (
                <div className="sg-pad-in">
                  <EmptyCell
                    label="لا محاضرات في هذا التصنيف"
                    note={lecFilter === 'done'
                      ? 'لم تُكمل محاضرة كاملة بعد. «تابع من هنا» يقودك إلى أول محاضرة غير منتهية.'
                      : (words.provider ? 'كل محاضرات الدورة مكتملة عندك. أنجزت المنهج كاملاً.' : 'كل محاضرات المقرر مكتملة عندك. أنجزت المنهج كاملاً.')}
                  />
                </div>
              ) : (
                <DataSheet
                  caption={words.provider ? 'قائمة محاضرات الدورة' : 'قائمة محاضرات المقرر'}
                  columns={lectureColumns}
                  rows={filteredLectures}
                  /* the «تابع من هنا» row spends the ONE royal pin —
                     the row the continue strip points at. */
                  rowTone={(lec) => (data.lectures.indexOf(lec) === nextLecIdx ? 'signal' : undefined)}
                />
              )}
            </>
          )}
        </SheetSection>
      </section>

      {/* Materials + Schedule — the lateral 2:1 division keeps its
          geometry; each board joins the framed sheet grammar. */}
      <div className="grid-2-1">
        <section id="course-materials" aria-label="المواد المرفقة">
        <SheetSection
          title="المواد المرفقة"
          pad="none"
          aside={
            data.materials.length > 0 ? (
              <BarCount
                n={data.materials.length}
                srLabel={countAr(data.materials.length, ['ملف واحد متاح', 'ملفان متاحان', 'ملفات متاحة', 'ملفاً متاحاً'])}
              />
            ) : undefined
          }
        >
          {!data.materials.length ? (
            <div className="sg-pad-in">
              <EmptyCell
                label={words.provider ? 'المدرّب لم يرفع مواد بعد' : 'الأستاذ لم يرفع مواد بعد'}
                note="ستظهر هنا الملفات والمراجع فور رفعها: العروض التقديمية، أوراق العمل، والقراءات."
              />
            </div>
          ) : (
            <div className="sg-pad-in flex-col gap-2">
              {data.materials.map((m) => {
                const label = MATERIAL_TYPE_LABEL[m.type as keyof typeof MATERIAL_TYPE_LABEL] ?? m.type;
                /* r144 (T1-h F8) made the row a real link; r164d
                 * (course flow) routes the target through the canonical
                 * materialHref helper (the DownloadsPage contract)
                 * instead of an inline regex: the /files/materials/
                 * namespace (uploaded course PDFs) previously fell
                 * through to a raw relative href that the SPA can't
                 * serve with the Bearer token — a dead click — and
                 * reserved demo hosts now read as the honest
                 * «غير متوفر بعد» non-link. The helper's ?back= rides
                 * /student/downloads (a valid, coherent destination). */
                const target = materialHref({ url: m.url, name: m.name });
                const body = (
                  <>
                    <Icon icon={MATERIAL_TYPE_ICON[m.type as MaterialType] ?? FileText} size={16} className="text-muted" />
                    <div className="list-row-body">
                      <div className="list-row-title" title={m.name}>{m.name}</div>
                      <div className="list-row-sub"><bdi>{label}</bdi> · {formatDateAr(m.createdAt)}</div>
                    </div>
                    {/* r157 (W2-F7): the trailing type Badge is deleted — the
                        sub line already carries the same label (and now the
                        icon encodes it too); the row read “PDF · PDF”. */}
                  </>
                );
                if (target.kind === 'viewer') {
                  return <Link key={m.id} className="list-row" to={target.to}>{body}</Link>;
                }
                if (target.kind === 'external') {
                  return (
                    <a key={m.id} className="list-row" href={target.href} target="_blank" rel="noreferrer noopener">
                      {body}
                    </a>
                  );
                }
                return (
                  <div key={m.id} className="list-row">
                    {body}
                    <span className="text-xs text-subtle" role="note">غير متوفر بعد</span>
                  </div>
                );
              })}
            </div>
          )}
        </SheetSection>
        </section>

        <section id="course-schedule" aria-label="الجدول الأسبوعي">
        <SheetSection
          title="الجدول الأسبوعي"
          pad="none"
          aside={
            data.schedule.length > 0 ? (
              <BarCount
                n={data.schedule.length}
                srLabel={countAr(data.schedule.length, ['حصة أسبوعية واحدة', 'حصتان أسبوعيتان', 'حصص أسبوعية', 'حصة أسبوعية'])}
              />
            ) : undefined
          }
        >
          {!data.schedule.length ? (
            <div className="sg-pad-in">
              <EmptyCell
                label={words.provider ? 'لم يُنشَر جدول هذه الدورة بعد' : 'لم يُنشَر جدول هذا المقرّر بعد'}
                note="سيظهر هنا فور تثبيت مواعيد المحاضرات الأسبوعيّة."
              />
            </div>
          ) : (
            <div className="sg-pad-in flex-col gap-2">
              {data.schedule.map((s) => (
                <div key={s.id} className="list-row">
                  <span className="list-row-meta"><bdi className="font-mono">{s.startTime}–{s.endTime}</bdi></span>
                  <div className="list-row-body">
                    <div className="list-row-title">{WEEKDAY_NAMES_AR[s.dayOfWeek] ?? '—'}</div>
                    <div className="list-row-sub">{s.room ?? 'قاعة تُحدَّد لاحقاً'}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SheetSection>
        </section>
      </div>

      {offeringId ? <RunTimetable offeringId={offeringId} /> : null}

      {/* الحضور — the roll-call ledger (the student-experience pass): the
          per-course attendance the backend has served all along
          (GET /offerings/:id/attendance — the server projects the
          caller's own record per session) but the course page never
          surfaced. The summary strip rides the SAME canonical ratio the
          dashboard's «انتظام الدراسة» KPI computes, the rows are the
          server's newest-first sessions, and the status words come from
          the shared ATTENDANCE_LABELS register (the same words the
          institutional sheets speak). Pending / error / empty mirrors
          follow the sheet grammar — no fabricated sessions, no
          fabricated 100%. */}
      <section aria-label={words.provider ? 'حضور الدورة' : 'حضور المقرر'}>
      <SheetSection
        title="الحضور"
        pad="none"
        aside={
          !attendance.isPending && !attendance.isError && attendanceSessions.length > 0 ? (
            <BarCount
              n={attendanceSessions.length}
              srLabel={countAr(attendanceSessions.length, ['جلسة واحدة', 'جلستان', 'جلسات', 'جلسة'])}
            />
          ) : undefined
        }
      >
        {attendance.isPending ? (
          /* shape-matched skeleton: list rows (meta + title + sub lines) */
          <div className="sg-pad-in flex-col gap-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="list-row" aria-hidden>
                <Skeleton width={72} height={20} />
                <div className="list-row-body flex-col gap-2">
                  <Skeleton width="38%" height={13} />
                  <Skeleton width="26%" height={11} />
                </div>
              </div>
            ))}
          </div>
        ) : attendance.isError ? (
          <div className="sg-pad-in">
            <div className="ledger-row ledger-row-flat" role="alert">
              <span className="ledger-lead"><b>الحضور</b></span>
              <span className="ledger-what">
                تعذَّر تحميل سجلّ الحضور.{' '}
                <button type="button" className="btn ghost sm" onClick={() => attendance.refetch()}>إعادة المحاولة</button>
              </span>
            </div>
          </div>
        ) : attendanceSessions.length === 0 ? (
          <div className="sg-pad-in">
            <EmptyCell
              label="لا جلسات حضور بعد"
              note={words.provider ? 'لم يُسجَّل أي حضور لهذه الدورة حتى الآن. يظهر السجل هنا بعد أول جلسة يسجّلها المدرّب.' : 'لم يُسجَّل أي حضور لهذا المقرر حتى الآن. يظهر السجل هنا بعد أول جلسة يسجّلها الأستاذ.'}
            />
          </div>
        ) : (
          <>
            <div className="sg-pad-in flex flex-wrap items-center gap-2" role="group" aria-label={words.provider ? 'ملخص حضورك في هذه الدورة' : 'ملخص حضورك في هذا المقرر'}>
              <span className="sg-flag" data-tone={attendancePctTone}>
                {attendancePct === null
                  ? <span className="font-mono">—</span>
                  : <span>نسبة الحضور <bdi className="font-mono">{formatPctValue(attendancePct, 0)}</bdi></span>}
              </span>
              {attendanceCounts.present > 0 && (
                <span className="sg-flag" data-tone="positive"><span>{ATTENDANCE_LABELS.PRESENT} <bdi className="font-mono">{formatInt(attendanceCounts.present)}</bdi></span></span>
              )}
              {attendanceCounts.late > 0 && (
                <span className="sg-flag" data-tone="signal"><span>{ATTENDANCE_LABELS.LATE} <bdi className="font-mono">{formatInt(attendanceCounts.late)}</bdi></span></span>
              )}
              {attendanceCounts.absent > 0 && (
                <span className="sg-flag" data-tone="danger"><span>{ATTENDANCE_LABELS.ABSENT} <bdi className="font-mono">{formatInt(attendanceCounts.absent)}</bdi></span></span>
              )}
              {attendanceUnmarked > 0 && (
                <span className="sg-flag" data-tone="danger"><span>غير مسجَّل (يُحتسب غيابًا) <bdi className="font-mono">{formatInt(attendanceUnmarked)}</bdi></span></span>
              )}
              {attendanceCounts.excused > 0 && (
                <span className="sg-flag" data-tone="quiet"><span>{ATTENDANCE_LABELS.EXCUSED} <bdi className="font-mono">{formatInt(attendanceCounts.excused)}</bdi></span></span>
              )}
            </div>
            <div className="sg-pad-in flex-col gap-2">
              {attendanceSessions.map((s) => {
                /* The server projects this session's records down to the
                   caller's own row (STUDENT scope) — absent record ⇒ an
                   unmarked session, rendered honestly without a flag. */
                const own = s.records[0];
                const status = own?.status;
                return (
                  <div key={s.id} className="list-row">
                    <span className="list-row-meta"><bdi className="font-mono">{formatDateAr(s.date)}</bdi></span>
                    <div className="list-row-body">
                      <div className="list-row-title">{s.topic?.trim() ? s.topic : 'جلسة حضور'}</div>
                      <div className="list-row-sub">
                        {WEEKDAY_NAMES_AR[new Date(s.date).getUTCDay()] ?? null}
                        {own?.notes && (status === 'PRESENT' || !own.notes.includes('تلقائي')) ? <> · {own.notes}</> : null}
                      </div>
                    </div>
                    {status && (
                      <span className="sg-flag" data-tone={attendanceStatusTone[status]}>{ATTENDANCE_LABELS[status]}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </SheetSection>
      </section>

      <section id="course-assignments" aria-label={words.provider ? 'واجبات الدورة' : 'واجبات المقرر'}>
      {/* R359 (final sweep): the assignments ledger joins the DataSheet
          register — mono weights + dates + the §B2 due chips. */}
      <SheetSection
        title="الواجبات"
        pad="none"
        aside={
          data.assignments.length > 0 ? (
            <BarCount
              n={data.assignments.length}
              srLabel={countAr(data.assignments.length, ['واجب واحد', 'واجبان', 'واجبات', 'واجباً'])}
            />
          ) : undefined
        }
      >
        <div className="sg-pad-in">
          <p className="r305c-sec-note">مواعيد التسليم ووزن كل واجب في درجة {words.provider ? 'الدورة' : 'المقرر'} — التسليم من <Link to="/student/courses" className="text-link">{words.provider ? 'صفحة دوراتك' : 'صفحة مقرّراتك'}</Link>.</p>
        </div>
        {!data.assignments.length ? (
          <div className="sg-pad-in">
            <EmptyCell
              label="لا توجد واجبات نشطة"
              note={words.provider ? 'حالياً لا شيء بانتظارك في هذه الدورة. وقت جيد لمراجعة المحاضرات السابقة.' : 'حالياً لا شيء بانتظارك في هذا المقرر. وقت جيد لمراجعة المحاضرات السابقة.'}
            />
          </div>
        ) : (
          <DataSheet
            caption={words.provider ? 'قائمة واجبات الدورة' : 'قائمة واجبات المقرر'}
            columns={assignmentColumns}
            rows={[...data.assignments].sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())}
          />
        )}
      </SheetSection>
      </section>
    </PageFrame>
    </div>
  );
}
