import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { useUpcomingSessions, type UpcomingSession } from '../../hooks/useUpcomingSessions';
import { tripoliClock } from '../../components/schedule/tripoliClock';
import { Play, Eye, AlertCircle, ArrowLeft, GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ErrorState, EmptyState, ListSkeleton, Skeleton,
} from '../../components/primitives/States';
import {
  PageFrame, PageHeader, RowList, RowItem, TodayList,
} from '../../components/patterns';
/* r365 — the momentum strip rides the KPI-BAND register: huge numerals
 * in hairline cells + flat delta flags (the reference's KPI grammar on
 * the student's primary dashboard). Same five facts, same order. */
import { KpiBand, type KpiItem } from '../../components/patterns';
/* R325 P2.5 — the INDICATOR language (patterns/indicators): the
 * dashboard is its showpiece. Imported DIRECTLY, not via the patterns
 * barrel — the barrel's signatures are CONTRACT-frozen and a `RulerGauge`
 * re-export there would collide with the r319 student kit's semester
 * ruler (aliased `SemesterRuler` below). */
import {
  RulerGauge, SegmentedProgress, MasteryCells,
  ScheduleStrip, GradeBars, groupSlotsByDay, watchState, gradeBands,
} from '../../components/patterns/indicators';
import { CountIn } from '../../components/motion/CountIn';
/* r420b slice 1 — home-hero life: kinetic section headings + the GPA
   cell counting once through lib/life countTo (its 2-decimal datum is
   beyond CountIn's integer/1-decimal ceiling). Response tier only. */
import { KineticHeading } from '../../components/kinetic/KineticHeading';
import { useCountUp } from '../../lib/life/useLife';
import { useLifeReveal } from '../../components/student/useLifeReveal';
/* r405 W1 — FLIP list life for the deadlines list (reorders slide,
 * new rows rise; reduced-motion no-op by construction). */
import { useFlipList } from '../../lib/life/flip';
/* r403 (B2 · lane B): the course → course-detail shared element —
   the VT-armed navigation for the «مقرّراتك» rows + its scoped VT CSS. */
import { courseVtName, useCourseVtNavigate, LectureVtLink, lectureVtName } from '../../components/student';
import DayLine, { buildDayLine, clockMinutes, roomText, type DaySlot } from '../../components/student/DayLine';
import '../../styles/student/course-vt.css';
import '../../styles/student/dayline.css';
import { Num } from '../../components/primitives/Num';
import { Icon } from '../../components/Icon';
import { useAuthStore } from '../../stores/auth.store';
import {
  useStudentDashboard, useResume, useTrainingCatalog, useGaps,
  useMyEnrollments, useOfferingLectures, useStudentResults,
  type MyEnrollment,
} from '../../hooks/useResources';
import { EXAM_KIND_LABEL, courseIcon } from '../../lib/courseMeta';
import { countAr } from '../../lib/format';
import { tripoliWeekday, tripoliDayKey } from '../../lib/calendar';
import { formatInt, formatNum, formatDate, formatTime, formatPctValue } from '../../utils/numbers';
/* R319 C1-C — the visible-text hygiene layer (§B2 seed leaks + §E-10):
   no raw revision codes, no placeholder test names, ONE numeral system
   (Latin), real ar-LY dates, <bdi> on every mixed run. */
import { sanitizeVisibleText } from '../../utils/display-text';
/* R305 DS — the shared student vocabulary + this page's family sheet.
 * Page-chunk CSS loads after main.tsx's global sheets, so the family
 * refinements win same-specificity ties over the frozen student.css
 * recipes they restyle (the deep-band hero). */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-dashboard.css';
/* R319 (c2-G1) — §B2: the dashboard joins the sheet system. The 7px
 * frame + grain + the ambient `SHEET S-01 · STUDENT` title line are
 * the shared shell's (C2-G2, live on every authenticated route); this
 * page's material is the SECTION BARS ([01]…[05] mono-indexed title
 * bars), the INDICATORS (the r319 semester ruler, per-course
 * CourseBars, StatusChips) and the hatched EmptyCells, joined since
 * P2.5 by the R325 indicator language (patterns/indicators.tsx +
 * r325-indicators.css — the showpiece application: the hero's
 * RulerGauge + lecture SegmentedProgress, the ScheduleStrip week
 * timetable, MasteryCells on the gaps rows, GradeBars in
 * the momentum band). */
import {
  SectionBar, BarCount, RulerGauge as SemesterRuler, CourseBar, StatusChip,
  EmptyCell, dueChip, type StatusChipTone,
} from '../../components/student';
import '../../styles/student/pages.css';
/* r404 W2 — the student home's own sheet (the انتظام الدراسة ribbon
   rides the momentum band). */
import '../../styles/student/app-student.css';
/* r422 W3 — the masthead stage: the deep-band greeting header. */
import '../../styles/student/s422-dash.css';
import { useTenantWords } from '../../hooks/useTenantWords';
/* ═══════════════════════════════════════════════════════════════════
   R304 (student workspace) — the dashboard reads like a workspace, not
   a report: masthead → the ONE next-learning-action hero band (the
   lecture arm first, then the training arm — its own surface again,
   above the lists) → «اليوم» TodayList (today's commitments + every
   still-actable exam) → the learning band (مقرّراتك rows with live
   progress in the main column, the recommended gaps rail beside it,
   every gap row a direct remediation link) → the momentum KPI band
   (r365: huge numerals + flat delta flags, the reference's KPI
   register) → the week ledger (day-anchored).
   The pure helpers below (classWhenMs / safeMs / examAgendaRow /
   pickTrainingResume) keep their exported contracts — the unit pins
   (DashboardPage-agenda / -exams-resume) stay byte-identical.
   ═══════════════════════════════════════════════════════════════════ */

/* r351 A2 (Q3): useGreeting retired with the header's greeting line. */
const DAY_LABEL: Record<'today' | 'tomorrow', string> = {
  today: 'اليوم',
  tomorrow: 'غداً',
};

function formatDue(iso: string): string {
  const d = new Date(iso);
  const diff = d.getTime() - Date.now();
  const days = Math.round(diff / 86400000);
  /* r413 W5 — the clock and its period marker stay one run: the plain
     space between «10:30» and «ص» is a line-break opportunity, and a
     narrow KPI chip left the lone «ص» dangling on a second line. */
  const time = formatTime(d, { hour: '2-digit', minute: '2-digit' }).replace(' ', '\u00A0');
  /* 22-c (A3 P3-2): a PAST-due assignment read «اليوم» (days <= 0) —
     "due today" for something due yesterday. Overdue gets its own
     label with the date; same-day (days === 0, incl. a passed hour)
     keeps «اليوم · الوقت». */
  if (days < 0) return `فات الموعد · ${formatDate(d, { day: 'numeric', month: 'short' })}`;
  if (days === 0) return `اليوم · ${time}`;
  if (days === 1) return `غداً · ${time}`;
  // Arabic plural rules inside the ≤6-day window: dual, then plural.
  if (days === 2) return `بعد يومين · ${time}`;
  if (days < 7) return `بعد ${days} أيام · ${time}`;
  return formatDate(d, { dateStyle: 'medium' });
}

/* r158 (6A14 P2) — agenda chronology. The agenda used to concatenate
 * per-kind buckets; these helpers anchor every row to a real instant
 * so the merged stream sorts ascending (the week ledger keeps that
 * truth). Exported for tests/unit/DashboardPage-agenda.test.ts. */
export function classWhenMs(
  c: { when: 'today' | 'tomorrow'; startTime: string },
  now: Date = new Date(),
): number {
  /* r443 — «today»/«tomorrow» follow the audience civil day, not the
     device calendar: a Sunday 23:00 UTC instant is Monday 01:00 in
     Tripoli, so the agenda must answer the Libyan day. The wall-clock
     hour still rides the device's locale-neutral setHours (the API
     sends HH:MM wall times against the audience zone, which is UTC+2
     without DST — the same offset the backend uses). */
  const [ty, tm, td] = tripoliDayKey(now).split('-').map(Number) as [number, number, number];
  const day = new Date(Date.UTC(ty, tm - 1, td));
  if (c.when === 'tomorrow') day.setUTCDate(day.getUTCDate() + 1);
  const parts = c.startTime.split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  const wellFormed =
    parts.length >= 2 && parts[0] !== '' && parts[1] !== '' &&
    Number.isFinite(h) && Number.isFinite(m) &&
    h >= 0 && h < 24 && m >= 0 && m < 60;
  if (wellFormed) {
    day.setUTCHours(h, m, 0, 0);
  } else {
    day.setUTCHours(23, 59, 59, 999);
  }
  return day.getTime();
}

export function safeMs(iso: string): number {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER;
}

/* r164-c — the exam row of the agenda: the pure half of the mapping
 * (chronology key, deep link, labels). Exported for
 * tests/unit/DashboardPage-exams-resume.test.ts; the JSX assembly in
 * the page consumes it directly. */
export interface AgendaExamSource {
  id: string;
  title: string;
  kind: string;
  whenAt: string;
  phase: 'opens' | 'closes';
  courseCode: string | null;
}

export interface ExamAgendaRow {
  id: string;
  whenMs: number;
  to: string;
  /** The Arabic ExamKind label ('نهائي', 'نصفي', …); unknown kinds
   *  fall back to the generic «اختبار» (D17-1: اختبار, never امتحان). */
  kindLabel: string;
  /** «يفتح باب الاختبار» for a future window, «آخر موعد للتسليم» for
   *  the open window's deadline. */
  metaLabel: string;
}

export function examAgendaRow(e: AgendaExamSource): ExamAgendaRow {
  return {
    id: `e-${e.id}`,
    whenMs: safeMs(e.whenAt),
    to: `/student/online-exams/${e.id}`,
    kindLabel: (EXAM_KIND_LABEL as Record<string, string>)[e.kind] ?? 'اختبار',
    metaLabel: e.phase === 'opens' ? 'يفتح باب الاختبار' : 'آخر موعد للتسليم',
  };
}

function gpaTone(gpa: number): { label: string; color: 'green' | 'amber' | 'red'; trend: 'up' | 'down' | 'flat' } {
  if (gpa >= 3.5) return { label: 'ممتاز', color: 'green', trend: 'up' };
  if (gpa >= 3.0) return { label: 'جيد جدّاً', color: 'green', trend: 'up' };
  if (gpa >= 2.0) return { label: 'جيد', color: 'amber', trend: 'flat' };
  return { label: 'بحاجة لتحسين', color: 'red', trend: 'down' };
}

/* r420b slice 1 — the GPA cell counts up ONCE through lib/life countTo
   (useCountUp, reveal-gated): the momentum band sits below the fold on
   both captures, so the count plays when SEEN, never unseen on mount;
   reduced motion snaps to the settled value inside countTo. The
   settled datum rides a visually-hidden twin — assistive tech reads
   the real GPA, never a mid-count frame; the counting span hides. */
const formatGpa = (n: number): string => formatNum(n, { maximumFractionDigits: 2 });

export function GpaCount({ value }: { value: number }) {
  const ref = useCountUp<HTMLSpanElement>(value, formatGpa);
  return (
    <>
      <span className="visually-hidden">{formatGpa(value)}</span>
      <span ref={ref} aria-hidden="true">{formatGpa(value)}</span>
    </>
  );
}

/* CountIn + motionTokenMs live in the motion kit now (the r341/A-Medic
 * promotion — QualityPages' wave-5-c twin and this original are ONE
 * component again; see components/motion/CountIn). */


type AgendaTone = 'accent' | 'gold' | 'red';
type AgendaItem = {
  kind: 'class' | 'assign' | 'live' | 'exam';
  id: string;
  /** r158 (6A14 P2): the chronology key — classes anchor to their
   *  start time (classWhenMs), assignments/live to their ISO date
   *  (safeMs). The merged list below sorts ascending by this. */
  whenMs: number;
  /** PP-X2 (audit P1-8): every agenda row is now a link — classes and
   *  assignments deep-link to their course (the course page carries the
   *  schedule + the upcoming-assignments table), live rows go to the
   *  broadcast page. */
  to: string;
  title: ReactNode;
  meta: ReactNode;
  tone: AgendaTone;
};

/* r164-c — the training arm of the resume decision. /me/resume answers
 * the LECTURE half (continue the most-recently-watched lecture, or
 * start the first unwatched one). When it returns null — every lecture
 * of every active enrollment is watched, or the student has no course
 * enrollments at all — the next honest action is the training track the
 * student is partway through (edX's "resume" promise, extended to the
 * self-development surface). Pure (exported for
 * tests/unit/DashboardPage-exams-resume.test.ts). */
export interface TrainingResumeTrack {
  slug: string;
  title: string;
  enrolled: boolean;
  isCompleted: boolean;
  completedLessons: number;
  progressPct: number;
}

export interface TrainingResumePick {
  slug: string;
  title: string;
  progressPct: number;
  /** true = a track already in progress (continue), false = unstarted (start). */
  started: boolean;
}

export function pickTrainingResume(
  tracks: readonly TrainingResumeTrack[],
): TrainingResumePick | null {
  const active = tracks.filter((t) => t.enrolled && !t.isCompleted);
  if (active.length === 0) return null;
  const inProgress = active
    .filter((t) => t.completedLessons > 0)
    .sort((a, b) => b.completedLessons - a.completedLessons);
  const pick = inProgress[0] ?? active[0];
  // active is non-empty, so pick is too — the guard is the
  // noUncheckedIndexedAccess type-narrow, not a real branch.
  if (!pick) return null;
  return {
    slug: pick.slug,
    title: pick.title,
    progressPct: pick.progressPct,
    started: pick.completedLessons > 0,
  };
}

/* r220 — plain-text projection of an agenda row's JSX title for the
   TodayList (its title slot is a string; bidi-critical runs stay in the
   meta ReactNode where the bdi wrappers live). */
function nodeText(n: ReactNode): string {
  if (n === null || n === undefined || typeof n === 'boolean') return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n)) return n.map(nodeText).join('');
  if (typeof n === 'object' && 'props' in (n as object)) {
    return nodeText((n as { props: { children?: ReactNode } }).props.children);
  }
  return '';
}

/* R319 (c2-G1) — the agenda row's mono status chip (§B2): LIVE for a
 * live broadcast (the ONE orange state — orange is never decoration),
 * the honest deadline label for assignments/exams (DUE TODAY / DUE nD /
 * OVERDUE / DUE — the same whole-day arithmetic formatDue rides), CLASS
 * for a scheduled session. Pure; feeds both the TodayList action slot
 * and the week ledger's trailing chip group. */
function agendaChip(item: AgendaItem, now: number): { label: string; tone: StatusChipTone } {
  if (item.kind === 'live') return { label: 'مباشر', tone: 'live' };
  if (item.kind === 'class') return { label: 'محاضرة', tone: 'quiet' };
  if (item.whenMs === Number.MAX_SAFE_INTEGER) return dueChip(Number.MAX_SAFE_INTEGER);
  return dueChip(Math.round((item.whenMs - now) / 86_400_000));
}

/* R304 — the next-learning-action decision (the r164-c contract kept:
   the lecture arm answers first, the training arm only when the
   lecture half is empty). Returns null when both arms are empty — the
   honest «nothing pinned» — and the page renders no hero band. */
type ResumeFocus =
  | {
    kind: 'lecture';
    continuing: boolean;
    progressPct: number;
    courseCode: string;
    courseName: string;
    lectureTitle: string;
    ordinal: number;
    durationSec: number;
    /* P2.5 — the offering's id, so the hero can mount the real lecture
     * SegmentedProgress (the course-completion instrument row). */
    offeringId: string;
    to: string;
    /* r405 W2 — the lecture's own id (the VT pair's name key). */
    lectureId: string;
  }
  | {
    kind: 'track';
    started: boolean;
    progressPct: number;
    title: string;
    slug: string;
  };

function resumeFocus(
  resume: ReturnType<typeof useResume>,
  training: ReturnType<typeof useTrainingCatalog>,
): ResumeFocus | null {
  const r = resume.data;
  if (r) {
    return {
      kind: 'lecture',
      continuing: r.mode === 'continue',
      progressPct: r.progressPct,
      courseCode: r.lecture.course.code,
      courseName: r.lecture.course.name,
      lectureTitle: r.lecture.title,
      ordinal: r.lecture.ordinal,
      durationSec: r.lecture.durationSec,
    /* r405 W2 — the raw lecture id, so the hero's CTA can pair the
     * lecture shared-element name with the player's h1. */
    lectureId: r.lecture.id,
      offeringId: r.lecture.offeringId,
      to: `/student/lectures/${r.lecture.id}`,
    };
  }
  const t = training.data ? pickTrainingResume(training.data) : null;
  if (t) {
    return {
      kind: 'track',
      started: t.started,
      progressPct: t.progressPct,
      title: t.title,
      slug: t.slug,
    };
  }
  return null;
}

/** m:ss wall clock for the hero's context note (real media duration). */
function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* The hero band — the dashboard's ONE primary action, restyled by the
   R305 DS pass as the page's deep surface (r305s-band--deep: ink
   ground in light, paper ground in dark — theme-reactive) with the
   PP-X2 copper edge kept as the r305s-next rail grammar. The eyebrow
   lifts into the shared .r305s-eyebrow register; the course name is
   the band's display line; the CTA stays the page's ONLY accent
   button. P2.5: the progress instrument is the R325 RulerGauge (the
   drafting ruler — solid fill, clear end-tick, mono numerals) whose
   currentColor inks make it deep-band-proof by construction; the side
   note keeps the course code + lecture clock (data, never decoration). */
function DashResumeHero({ focus, inNowCard = false }: { focus: ResumeFocus; inNowCard?: boolean }) {
  const words = useTenantWords();
  /* LIFE v1 — the hero is the sheet's ONE primary action: it settles
   * first (children cascade), its ruler draws to the real value once
   * seen (RulerGauge life-draw). Response tier, one-time, reduced
   * motion collapses through the contract tokens (docs/life/lane3). */
  const heroLife = useLifeReveal<HTMLElement>();
  /* P2.5 — the course-completion instrument row: the resume offering's
   * lectures as ONE SegmentedProgress run (full=watched through,
   * partial=begun, empty=untouched — the real watch events), mounted
   * only when the query lands; a pending/slow payload never fakes a
   * segment. The track arm has no offering — its query idles disabled. */
  const offeringLectures = useOfferingLectures(
    focus.kind === 'lecture' ? focus.offeringId : undefined,
  );
  const segments = useMemo(() => {
    const rows = offeringLectures.data;
    if (!rows || rows.length === 0) return null;
    return [...rows]
      .sort((a, b) => a.ordinal - b.ordinal)
      .map((le) => watchState(
        le.watchEvents?.reduce((m, w) => Math.max(m, w.watchedSec), 0) ?? 0,
        le.durationSec,
        le.watchEvents?.some((w) => w.completed) ?? false,
      ));
  }, [offeringLectures.data]);

  if (focus.kind === 'lecture') {
    const doneCount = segments ? segments.filter((s) => s === 'full').length : 0;
    return (
      <section aria-label="الخطوة التعليمية التالية" ref={heroLife} data-life-reveal="children">
        <div className={`dash-resume-card stu-hero r305s-band--deep dash-hero-deep${inNowCard ? ' dash-resume--in-now' : ''}`}>
          <div className="dash-resume-main">
            <span className="dash-resume-eyebrow r305s-eyebrow">{focus.continuing ? 'تابع' : 'الخطوة التالية'}</span>
            <span className="dash-resume-course-name">{focus.courseName}</span>
            <span className="dash-resume-lecture">
              <span style={{ viewTransitionName: lectureVtName(focus.lectureId) }}>
                المحاضرة <bdi>{formatInt(focus.ordinal)}</bdi> · {focus.lectureTitle}
              </span>
            </span>
            {/* P2.5 — the lecture's watched share as the drafting ruler
                (fill + a clear end-tick at the reading). The
                not-yet-started arm still renders the ruler at 0 — the
                honest empty register, never a fabricated progress. */}
            <div className="dash-resume-progress">
              <RulerGauge
                value={focus.continuing ? focus.progressPct : 0}
                /* r416: /me/resume mode 'start' names the FIRST UNCOMPLETED
                   lecture — a student who finished 1–4 reads «المحاضرة 5»
                   visually but was told «المحاضرة الأولى لم تُشاهد بعد»
                   under aria (the dishonesty the endpoint's own comment
                   bans). The not-started copy is reserved for mode
                   'fresh' (ordinal 1, progress 0). */
                ariaLabel={focus.continuing ? `تقدّم مشاهدة المحاضرة: ${focus.progressPct}%` : 'هذه المحاضرة لم تُشاهد بعد'}
              />
            </div>
            {segments ? (
              <div className="dash-resume-segments">
                <span className="ind-microlabel">المحاضرات</span>
                <div className="dash-resume-segments-row">
                  <SegmentedProgress
                    segments={segments}
                    ariaLabel={`${words.provider ? 'محاضرات الدورة' : 'محاضرات المقرّر'}: أُنجزت ${formatInt(doneCount)} من ${formatInt(segments.length)}`}
                  />
                  <bdi className="dash-resume-segcount" dir="ltr">
                    {formatInt(doneCount)} / {formatInt(segments.length)}
                  </bdi>
                </div>
              </div>
            ) : offeringLectures.isPending ? (
              /* r395 CLS fix — the segments block's RESERVED SEAT: the
                 payload mounts the block ~60px after first paint and the
                 whole sheet below the hero jumped (measured 0.026 CLS
                 @320 — the lead's dashboard P1). The pending arm renders
                 the SAME structure (real wrapper classes → identical
                 line boxes at every width) with skeleton innards — the
                 payload swaps ink into a reserved seat instead of
                 pushing the sheet down. A resolved-empty payload removes
                 the seat honestly (no fake segments ever render). */
              <div className="dash-resume-segments" aria-hidden="true">
                <span className="ind-microlabel"><Skeleton width={58} height={14} /></span>
                <div className="dash-resume-segments-row">
                  <span className="ind-segments"><Skeleton width="100%" height={12} /></span>
                  <bdi className="ind-mono dash-resume-segcount" dir="ltr"><Skeleton width={30} height={14} /></bdi>
                </div>
              </div>
            ) : null}
          </div>
          <div className="dash-resume-cta stu-hero-side">
            {/* r405 W2: the hero's ONE primary action rides the lecture
                shared-element pair — the band's lecture line morphs into
                the player's title. */}
            <LectureVtLink to={focus.to} className="btn accent lg">
              <Icon icon={Play} size={16} />
              {focus.continuing ? 'متابعة' : 'ابدأ المشاهدة'}
            </LectureVtLink>
            <span className="dash-resume-side-note r305s-meta-row">
              <bdi className="font-mono">{focus.courseCode}</bdi>
              <span className="r305s-meta-sep" aria-hidden="true" />
              <bdi>{formatClock(focus.durationSec)}</bdi>
            </span>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="الخطوة التعليمية التالية" ref={heroLife} data-life-reveal="children">
      <div className="dash-resume-card stu-hero r305s-band--deep dash-hero-deep">
        <div className="dash-resume-main">
          <span className="dash-resume-eyebrow r305s-eyebrow">{focus.started ? 'تابع' : 'الخطوة التالية'}</span>
          <span className="dash-resume-course-name">{focus.title}</span>
          <span className="dash-resume-lecture">مسار التطوير الذاتي · {focus.started ? <>أنجزت <Num>{formatPctValue(focus.progressPct, 0)}</Num> من دروسه</> : 'سجّلت فيه ولم تبدأه بعد'}</span>
          {/* P2.5 — the same drafting ruler on the training arm (0 stays
              the honest empty register for an unstarted track). */}
          <div className="dash-resume-progress">
            <RulerGauge
              value={focus.started ? focus.progressPct : 0}
              ariaLabel={focus.started ? `تقدّم المسار التدريبي: ${focus.progressPct}%` : 'مسار لم يبدأ بعد'}
            />
          </div>
        </div>
        <div className="dash-resume-cta stu-hero-side">
          <Link to={`/training/${focus.slug}`} className="btn accent lg">
            <Icon icon={Play} size={16} />
            {focus.started ? 'متابعة المسار' : 'ابدأ المسار'}
          </Link>
        </div>
      </div>
    </section>
  );
}

/* The «مقرّراتك» row — the live-learning list of the workspace. Same
   row grammar as the courses page (leading tinted well + trailing
   progress), minus the per-offering lecture fetch the dashboard does
   not need: the row's truth is its progress + its teacher.
   R319 (c2-G1): the trailing progress is the §B2 CourseBar — a
   hairline track with an ink fill and a taller END-TICK at the exact
   value, the course code in mono at the start and the percentage in
   mono at the end (the drafting-machine register: the tick is the
   reading, the fill is the glance). Neutral ink — contrast marks the
   semester/LIVE signal. */
function DashCourseRow({ e }: { e: MyEnrollment }) {
  const words = useTenantWords();
  const c = e.offering.course;
  const Cmp = courseIcon(c.code ?? c.name);
  const teacher = `${words.title}${e.offering.teacher.firstName} ${e.offering.teacher.lastName}`;
  /* r403 (B2 · lane B): the row is the clicked course card — its
   * whole-line link (RowItem to) rides the course → course-detail
   * shared-element transition: the row itself carries the offering's
   * view-transition-name (the recorded RowItem vtName pass-through),
   * and the click-capture wrapper intercepts the inner Link's plain
   * activation to run the VT-armed navigation (modified clicks and
   * default-prevented ones fall through untouched). */
  const navigateWithVt = useCourseVtNavigate();
  const interceptRowClick = (ev: MouseEvent<HTMLDivElement>) => {
    const anchor = (ev.target as Element | null)?.closest('a[href]');
    if (!anchor) return;
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    ev.stopPropagation();
    navigateWithVt(`/student/courses/${e.offering.id}`);
  };
  return (
    <div onClickCapture={interceptRowClick}>
      <RowItem
        to={`/student/courses/${e.offering.id}`}
        vtName={courseVtName(e.offering.id)}
      leading={
        <span className="courses-row-icon">
          <Icon icon={Cmp} size={18} />
        </span>
      }
      title={c.name}
      meta={teacher}
      trailing={
        <span className="stu-course-progress">
          <CourseBar
            code={c.code ?? undefined}
            pct={e.progressPct}
            ariaLabel={`تقدّم ${words.provider ? 'دورة' : 'مقرّر'} ${c.name}: ${e.progressPct}%`}
          />
          <span className="btn ghost sm courses-row-go">
            {e.progressPct > 0 ? 'تابع' : 'ابدأ'}
            <Icon icon={ArrowLeft} size={16} />
          </span>
        </span>
      }
      />
    </div>
  );
}

/** Today's line: the weekly slots, except for a run with a dated session today,
 * which shows that session instead, or nothing when it was cancelled. */
export function dayLineSlots(
  enrollments: ReadonlyArray<{ offering: { id: string; course: { name: string; code: string }; schedule: ReadonlyArray<{ id: string; dayOfWeek: number; startTime: string; endTime: string; room?: string | null }> } }>,
  sessions: ReadonlyArray<UpcomingSession>,
  now: Date = new Date(),
): DaySlot[] {
  const dayKey = tripoliDayKey(now);
  const todays = sessions.filter((s) => tripoliDayKey(s.startsAt) === dayKey);
  const replaced = new Set(todays.map((s) => s.offeringId));
  const today = tripoliWeekday(now);
  const weekly = enrollments
    .filter((e) => !replaced.has(e.offering.id))
    .flatMap((e) =>
      e.offering.schedule
        .filter((s) => s.dayOfWeek === today)
        .map((s) => ({
          id: s.id,
          title: e.offering.course.name,
          code: e.offering.course.code,
          room: s.room ?? null,
          start: s.startTime,
          end: s.endTime,
          /* r425 FS6 — the hub's now-line lands on the course page. */
          to: `/student/courses/${e.offering.id}`,
        })),
    );
  const dated = todays
    .filter((s) => s.status !== 'CANCELLED')
    .map((s) => ({
      id: s.id,
      title: s.courseName,
      code: s.courseCode,
      room: s.room ?? s.facilityName,
      start: tripoliClock(s.startsAt),
      end: tripoliClock(s.endsAt),
      to: `/student/courses/${s.offeringId}`,
    }));
  return [...weekly, ...dated].sort((a, b) => a.start.localeCompare(b.start));
}

export default function StudentDashboardPage() {
  const words = useTenantWords();
  const user = useAuthStore((s) => s.user);
  const dash = useStudentDashboard();
  // Independent of the dashboard aggregate — the hero renders (or not)
  // the moment ITS payload lands, and never blocks the strip below.
  const resume = useResume();
  // r164-c: the training catalog feeds the hero's second arm (only
  // consulted when the lecture payload is null — see pickTrainingResume).
  const trainingCatalog = useTrainingCatalog();
  // r220: the recommended gaps join the learning band (سدّ الفجوة direct).
  const gaps = useGaps();
  // R304: the «مقرّراتك» list rides its own query — the workspace's
  // current-courses surface, independent of the dashboard aggregate.
  const enrollments = useMyEnrollments();
  // P2.5 — the results distribution feeds the momentum band's GradeBars
  // (the graded works' own scores + the headline average marking the
  // student's band). Independent query — renders when it lands.
  const results = useStudentResults();

  /* LIFE v1 — the resolved sheet reveals in deliberate order: the
   * semester ruler draws, the hero settles, today's rows cascade, the
   * two disclosures and the momentum band follow with the contract
   * stagger. One-time, seen-once, never re-hidden; reduced motion
   * collapses through the contract tokens (docs/life/lane3/LIFE.md). */
  const semesterLife = useLifeReveal<HTMLElement>();
  const todayLife = useLifeReveal<HTMLElement>();
  const learnLife = useLifeReveal<HTMLDivElement>();
  const momentumLife = useLifeReveal<HTMLElement>();
  const aiLife = useLifeReveal<HTMLElement>();
  /* r405 W1 — the deadlines list's FLIP: when the agenda re-sorts (a
   * live slot passes, a deadline lands) the rows slide to their new
   * places instead of teleporting. */
  const todayFlip = useFlipList<HTMLUListElement>();

  /* P2.5 — the week's real timetable for the [02] ScheduleStrip: every
     enrollment's own schedule slots (dayOfWeek 0=Sunday … the
     WEEKDAY_NAMES_AR contract) grouped Sunday-first. Enrollments
     pending ⇒ seven honest empty day columns, never a fake timetable.
     (Hooks ride before the early returns — the pending/error/preview
     mirrors render from the same hook order.) */
  const scheduleColumns = useMemo(
    () => groupSlotsByDay(
      (enrollments.data ?? []).flatMap((e) =>
        e.offering.schedule.map((s) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          start: s.startTime,
          end: s.endTime,
          code: e.offering.course.code,
          room: s.room ?? null,
        })),
      ),
    ),
    [enrollments.data],
  );

  /* r421-F1 — «خط اليوم»: today's own slots from the live timetable
     (dayOfWeek 0=Sunday), sorted by clock. The band answers «where am
     I in my day?» before the lists do. */
  const dated = useUpcomingSessions('LEARNER');
  const todaySlots = useMemo<DaySlot[]>(() => {
    return dayLineSlots(enrollments.data ?? [], dated.sessions);
  }, [enrollments.data, dated.sessions]);
  /* P20 — the class the «now» card is announcing, re-read each minute so
     its row returns to «اليوم» once it ends. */
  const [nowMin, setNowMin] = useState(() => clockMinutes(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setNowMin(clockMinutes(new Date())), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const liveSlot = buildDayLine(todaySlots, nowMin).current;

  const focus = resumeFocus(resume, trainingCatalog);
  if (dash.isPending) {
    /* r220 loading mirror — the resolved page leads with the PageHeader,
       the TodayList (its continue-learning row first), the gaps list,
       the stat line, then the week list. Every slot renders the
       resolved section's class + approximate footprint, so the
       pending → resolved handoff moves nothing (the r172b
       loading-closure contract, re-mirrored for the pattern anatomy). */
    return (
      /* r427: the mirror carries the r404-dash masthead class the loaded
         view mounts — without it the r422 deep band (its 24px pad-lg and
         ink colors) never arms in pending, and the header grew 16px of
         padding + one seat of meta at resolve (the r351 CLS belt's 32). */
      <div className="r319s-page r404-dash">
        <PageFrame width="default">
          <header className="pf-page-header" aria-busy="true" aria-live="polite">
            <div className="pf-page-header-main">
              {/* r389 Q5 — the graphic-header glyph renders identically in
                  the mirror (static art, same footprint: the CLS pin). */}
              <span className="page-glyph icon-container icon-container--lg icon-chip icon-duo" aria-hidden="true">
                <Icon icon={GraduationCap} size={24} />
              </span>
              <div className="pf-page-header-text">
                {/* r427: the mirror's title rides the SAME KineticHeading the
                    resolved masthead mounts — its split line box is 60px vs
                    the plain h1's 54; same seat, same footprint. The meta
                    stays the text column's third row (the resolved seat). */}
                <p className="pf-eyebrow">{words.learning}</p>
                <h1 className="pf-page-title"><KineticHeading text="لوحة التحكم" /></h1>
                <p className="pf-page-desc">جارٍ تحضير لوحتك…</p>
                <div className="pf-page-meta" aria-hidden="true">
                  <Skeleton width={132} height={13} />
                </div>
              </div>
            </div>
          </header>
          <DayLine slots={[]} pending />
          <ListSkeleton rows={3} />
          {focus ? <DashResumeHero focus={focus} /> : (resume.isPending || trainingCatalog.isPending) && (
            /* The hero slot — reserved at the band's footprint so the
               pending → resolved handoff moves nothing (the r172b
               loading-closure contract, re-mirrored for the R304 hero).
               It collapses honestly when BOTH arms settle to null.
               R305: the mirror carries the DEEP band classes so the
               skeleton reads as the same ink/paper surface the resolved
               hero lands on (the reference pending mirror anatomy). */
            <div className="dash-resume-card stu-hero stu-hero-skel r305s-band--deep dash-hero-deep" aria-hidden="true">
              <div className="dash-resume-main">
                <Skeleton width={120} height={13} />
                <Skeleton width="52%" height={24} />
                <Skeleton width="38%" height={13} />
                {/* P2.5 — the mirror carries the RULER's footprint (the
                    resolved hero's instrument row), not the retired ring. */}
                <Skeleton width="46%" height={30} />
                <Skeleton width="38%" height={12} />
              </div>
              <Skeleton width={170} height={48} rounded="var(--r-full)" />
            </div>
          )}
          {/* r365 — the momentum strip mirrors the RESOLVED register now:
              the KPI band's grid (same .sg-kpis class → same columns →
              the handoff moves nothing), each cell holding the label +
              numeral bars (the loading-closure discipline). */}
          <div className="dash-momentum" aria-busy="true">
            <div className="r305s-rule-labeled" aria-hidden="true">ملخّص دراستك</div>
            <div className="sg-kpis" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="sg-kpi">
                  <Skeleton width={84} height={12} />
                  <Skeleton width={96} height={30} />
                  <Skeleton width={72} height={12} />
                </div>
              ))}
            </div>
          </div>
          <ListSkeleton rows={3} />
        </PageFrame>
      </div>
    );
  }
  if (dash.isError || !dash.data) {
    return (
      <div className="r319s-page r404-dash">
        <PageFrame width="default">
          <PageHeader title={<KineticHeading text="لوحة التحكم" />} eyebrow={words.learning} icon={GraduationCap} />
          <ErrorState
            message="تعذَّر تحميل لوحة التحكّم"
            error={dash.error}
            onRetry={() => dash.refetch()}
          />
        </PageFrame>
      </div>
    );
  }

  const d = dash.data;

  // ADMIN/OWNER preview path — no studentProfile of their own. Render an
  // honest "preview" surface instead of crashing on d.profile.gpa.
  if (d.preview || !d.profile) {
    return (
      <div className="r319s-page r404-dash">
        <PageFrame width="default">
          <PageHeader
            title={<KineticHeading text="لوحة التحكم" />} eyebrow={words.learning}
            icon={GraduationCap}
            keepDescription description={words.provider ? 'معاينة لوحة المتدرّب. يحتاج هذا العرض إلى ملف متدرّب فعليّ.' : 'معاينة لوحة الطالب. يحتاج هذا العرض إلى ملف طالب فعليّ.'}
          />
          <div className="card">
            <EmptyState
              icon={Eye}
              title="عرض معاينة"
              description={words.provider ? `لوحة التحكّم مخصّصة للمتدرّبين، وحسابك الحالي ${ user?.role === 'OWNER' ? 'مالك المنصّة' : 'إداريّ' }، لذلك تظهر لك صفحة معاينة فارغة. للاطّلاع على لوحة متدرّب حقيقيّة، استخدم حساب متدرّب مسجَّل.` : `لوحة التحكّم مخصّصة للطلّاب، وحسابك الحالي ${
                user?.role === 'OWNER' ? 'مالك المنصّة' : 'إداريّ'
              }، لذلك تظهر لك صفحة معاينة فارغة. للاطّلاع على لوحة طالب حقيقيّة، استخدم حساب طالب مسجَّل أو زر صفحة كلّيّة من قائمة الكلّيّات.`}
            />
          </div>
        </PageFrame>
      </div>
    );
  }

  // The profile field has no period or evidence flag, and zero is also its schema default.
  const profileGpa = d.profile.gpa > 0 && Number.isFinite(d.profile.gpa) ? d.profile.gpa : null;
  const tone = profileGpa === null ? null : gpaTone(profileGpa);
  const courseProgressPct = d.progress.avgEnrollmentProgressPct;

  // Compose the agenda from three real sources, then merge them into
  // ONE chronological stream — ascending whenMs (r158 6A14 P2: the old
  // kind-concatenation let a live broadcast render below tomorrow's
  // class; equal keys keep the stable per-kind order).
  // Latin runs (course codes, time ranges) are bdi-wrapped so the bidi
  // algorithm never scrambles them inside the Arabic sentence.
  const isLive = (c: { when: string; offeringId: string; startTime: string }) =>
    liveSlot !== null && c.when === 'today' && c.startTime === liveSlot.start
    && `/student/courses/${c.offeringId}` === liveSlot.to;
  const liveHidden = d.agenda.classes.some(isLive);
  const agenda: AgendaItem[] = [
    ...d.agenda.classes.filter((c) => !isLive(c)).slice(0, 4).map<AgendaItem>((c) => ({
      kind: 'class', id: `c-${c.id}`,
      whenMs: classWhenMs(c),
      to: `/student/courses/${c.offeringId}`,
      title: <>{c.courseName}{c.room ? <> · <bdi>{roomText(c.room)}</bdi></> : ''}</>,
      meta: <>{DAY_LABEL[c.when]} · <bdi>{c.startTime}–{c.endTime}</bdi></>,
      tone: c.when === 'today' ? 'accent' : 'gold',
    })),
    ...d.agenda.assignments.slice(0, 3).map<AgendaItem>((a) => ({
      kind: 'assign', id: `a-${a.id}`,
      whenMs: safeMs(a.dueAt),
      to: `/student/courses/${a.offeringId}`,
      title: <>{a.title} (<bdi>{a.courseCode}</bdi>)</>,
      meta: <><bdi>{formatDue(a.dueAt)}</bdi></>,
      tone: 'gold',
    })),
    ...d.agenda.live.slice(0, 2).map<AgendaItem>((l) => ({
      kind: 'live', id: `l-${l.id}`,
      whenMs: safeMs(l.scheduledAt),
      to: '/student/live',
      /* A LIVE broadcast that has already started belongs at the very
         top of the stream: its whenMs (scheduledAt) has already passed,
         so ascending sort puts it there naturally. */
      title: <>بثّ مباشر: {l.title}</>,
      meta: <><bdi>{l.offering.course.code}</bdi> · <bdi>{formatDue(l.scheduledAt)}</bdi></>,
      tone: 'red',
    })),
    // r164-c — the fourth bucket: still-actable exams.
    ...(d.agenda.exams ?? []).slice(0, 4).map<AgendaItem>((e) => {
      const row = examAgendaRow(e);
      return {
        kind: 'exam' as const, id: row.id,
        whenMs: row.whenMs,
        to: row.to,
        title: (
          <>
            {e.title}
            {e.courseCode ? <> (<bdi>{e.courseCode}</bdi>)</> : null}
          </>
        ),
        meta: <>{row.metaLabel} <bdi>{formatDue(e.whenAt)}</bdi></>,
        tone: 'red' as const,
      };
    }),
  ].sort((a, b) => a.whenMs - b.whenMs);

  /* r220 — the TodayList split: today's rows lead the list; exams stay
     actable wherever their window sits, so they join the SAME list
     right after (never buried below the fold). The week ledger keeps
     the non-exam remainder grouped by real date. */
  /* r443 — end of the AUDIENCE civil day, in the same UTC-midnight
     convention classWhenMs uses (Tripoli wall treated as UTC hours so
     the boundary stays consistent with the agenda's whenMs). */
  const [ey, em, ed] = tripoliDayKey(new Date()).split('-').map(Number) as [number, number, number];
  const endOfToday = new Date(Date.UTC(ey, em - 1, ed, 23, 59, 59, 999));
  const today = agenda.filter((it) => it.whenMs <= endOfToday.getTime());
  const exams = agenda.filter((it) => it.kind === 'exam');
  /* r351 A2 (Q3, review fix): the «أسبوعك القادم» SECTION retired
     (three time surfaces on one screen) — but its information stays:
     the beyond-today, non-exam remainder joins the ONE TodayList after
     today's rows, at the calm `later` urgency with its honest DUE chip
     (the week strip carries the glance; the calendar owns the rest). */
  /* Classes stay in the week strip + the schedule page (their compact
     home); the deadline commitments join the list — they need action. */
  const upcoming = agenda.filter(
    (it) => it.whenMs > endOfToday.getTime() && it.kind !== 'exam' && it.kind !== 'class',
  ).slice(0, 1); // r351: ONE lookahead row — the calendar owns the rest

  const now = new Date();
  const dateLine = formatDate(now, { weekday: 'long', day: 'numeric', month: 'long' });
  /* r422 W3 — the masthead greets by the hour again (the F1 brief's
     living header; r351's minimalism kept the name — the hour word is
     still zero invention, just the clock reading itself). */
  const hour = now.getHours();
  const greeting = hour < 5 ? 'مرحباً' : hour < 12 ? 'صباح الخير' : 'مساء الخير';
  /* r351 A2 × r164-k: the masthead keeps the learner's own name in the
     description (the auth-login belt's real-data proof). Identity
     segments stay dropped — the name alone is what the contract asks. */
  const studentName = sanitizeVisibleText(user?.firstName ?? '');
  const termPct = d.term.progressPct;

  /* The gaps ledger: top 3 priority gaps with direct remediation.
     Honest states: pending → row skeletons; error → quiet retry row;
     empty → the panel says so in one line (no celebration banner). */
  const topGaps = (gaps.data ?? []).slice(0, 3);

  /* The hero band's decision (independent query — the band appears
     the moment ITS payload lands; the pending mirror above reserves
     its footprint while it flights). */

  /* In-progress courses lead the list — the workspace surfaces the
     nearest finish lines first, not the catalog order. */
  const sortedEnrollments = [...(enrollments.data ?? [])]
    .sort((a, b) => b.progressPct - a.progressPct);

  /* P2.5 — the graded-works distribution: the recent assignments' own
     scores over the six bands, the headline average marking the
     student's band (the orange one). Nothing graded ⇒ no instrument. */
  const gradedScores = (results.data?.recentAssignments ?? [])
    .map((a) => a.gradePct)
    .filter((v) => Number.isFinite(v));
  const gradeDist = gradedScores.length > 0
    ? gradeBands(gradedScores, results.data?.headline.avgGradePct ?? null)
    : null;

  /* r365 — the momentum KPIs: the same five facts, lifted into the
     KPI-band register (huge mono-leading numerals, hairline cells,
     flat delta flags). Deltas carry the old hint copy; the GPA flag
     rides its REAL trend direction, attendance flags its threshold
     register. Honest-empty stays (— + the empty register). */
  const momentumKpis: KpiItem[] = [
    // A provider awards no GPA or points.
    ...(words.provider ? [] : [{
      label: 'المعدل التراكمي في ملفّك',
      value: profileGpa === null ? '—' : <GpaCount value={profileGpa} />,
      empty: profileGpa === null,
      delta: tone?.label ?? 'لا بيانات مؤكّدة',
      deltaTone: tone?.trend === 'up' ? 'positive' : tone?.trend === 'down' ? 'danger' : 'neutral',
    } satisfies KpiItem]),
    {
      label: 'انتظام الدراسة عبر سجلّك',
      value: d.kpi.attendancePct !== null ? <CountIn value={d.kpi.attendancePct} /> : '—',
      unit: '٪',
      delta: d.kpi.attendancePct !== null
        ? d.kpi.attendancePct >= 80 ? 'فوق الحد' : d.kpi.attendancePct >= 60 ? 'قريب من الحد' : 'تحت الحد'
        : 'لا سجلات',
      deltaTone: d.kpi.attendancePct === null ? 'neutral' : d.kpi.attendancePct >= 80 ? 'positive' : d.kpi.attendancePct >= 60 ? 'warning' : 'danger',
      empty: d.kpi.attendancePct === null,
    },
    {
      label: 'مهام معلّقة خلال أسبوع',
      value: <CountIn value={d.kpi.pendingAssignmentsCount} />,
      /* r413 W5 — the cell carries the GLANCE (the relative day); the
         exact clock wrapped the 210px chip onto two lines. The Today
         list below keeps the full «··· · 10:30 ص». */
      delta: d.agenda.assignments[0] ? formatDue(d.agenda.assignments[0].dueAt).split(' · ')[0] : 'لا مهام قريبة',
      deltaTone: d.kpi.pendingAssignmentsCount === 0 ? 'positive' : 'neutral',
      deltaDir: d.kpi.pendingAssignmentsCount === 0 ? 'flat' : undefined,
    },
    ...(words.provider ? [] : [{
      label: 'نقاط الإنجاز',
      value: <CountIn value={d.kpi.totalXp} />,
      delta: d.kpi.cohortSize > 1
        ? `المركز ${d.kpi.rank}/${d.kpi.cohortSize}`
        : `مستوى ${d.profile.level}`,
    } satisfies KpiItem]),
    {
      label: words.provider ? 'إنجاز الدورات' : 'إنجاز المقرّرات',
      value: d.kpi.courseCount > 0 ? <CountIn value={courseProgressPct} /> : '—',
      unit: '٪',
      delta: d.kpi.courseCount > 0
        ? countAr(d.kpi.courseCount, ['تسجيل نشط واحد', 'تسجيلان نشطان', 'تسجيلات نشطة', 'تسجيلاً نشطاً'])
        : (words.provider ? 'لا دورات' : 'لا مقرّرات'),
      deltaTone: d.kpi.courseCount === 0 ? 'warning' : courseProgressPct >= 75 ? 'positive' : courseProgressPct === 0 ? 'warning' : 'neutral',
      empty: d.kpi.courseCount === 0,
    },
  ];

  /* R319 C1-C — the identity line, leak-proofed (§B2): institution
     names pass sanitizeInstitutionName (revision codes + placeholder
     test names like «قسم اختبار» drop to ''), segments join LISTWISE
     so an empty one never leaves a dangling «·», the year renders only
     as a finite 1..8 integer (medicine/pharmacy legitimately reach 8 —
     no lower hard cap, just data sanity), and the digit runs inside
     the Arabic sentence are bdi-isolated. */
  /* R319 C1-C — the meta line: REAL ar-LY term dates (Arabic month
     names + Latin digits — the «01/15 وينتهي 09/10» numeric shape and
     its invisible RLM are gone), every mixed run bdi-isolated.
     R319 (c2-G1): the semester's «X% من الفصل مضى» prose moved into the
     [01] section's RulerGauge — the % now rides the instrument's quiet
     mono meta (same datum, same Latin digits, one home). */

  return (
    <div className="r319s-page r404-dash">
      <PageFrame width="default">
        <PageHeader
          title={<KineticHeading text="لوحة التحكم" />} eyebrow={words.learning}
          icon={GraduationCap}
          description={studentName ? <>{greeting}، <bdi>{studentName}</bdi></> : undefined}
          meta={<bdi>{dateLine}</bdi>}
        />

        <DayLine name={studentName} slots={todaySlots} pending={enrollments.isPending} />



      {/* [02] اليوم — the ONE TodayList (r220): today's commitments first,
          then every still-actable exam. R319 (c2-G1): the section opens
          with the §B2 mono-indexed title bar (the honest actable-row
          count as its quiet mono meta — the digits the sheet prints as
          data, countAr for assistive tech) and the WEEK STRIP — the
          current week as 7 hairline cells, today INKED (the app's own
          Sunday-first order flowing RTL). Every row carries its mono
          StatusChip; the pattern list below keeps the urgency dots. */}
      <section aria-label="اليوم" className="dash-section" ref={todayLife} data-life-reveal="rows">
        <SectionBar
          title={<KineticHeading text="اليوم" />}
          meta={
            today.length + exams.length > 0 ? (
              <BarCount
                n={today.length + exams.length}
                srLabel={countAr(today.length + exams.length, ['التزام واحد اليوم', 'التزامان اليوم', 'التزامات اليوم', 'التزاماً اليوم'])}
              />
            ) : undefined
          }
        />
        {/* P2.5 — the week as the real TIMETABLE: the ScheduleStrip grows
            the WeekStrip grammar a slot body (same 7 columns, same mono
            day labels, the today header cell keeps the inked inversion)
            and fills each day with the enrollments' own schedule slots —
            mono times + mono course codes. No slots yet ⇒ one honest
            muted dash per day, never a fabricated timetable. */}
        <ScheduleStrip columns={scheduleColumns} />
        <TodayList
          listRef={todayFlip}
          items={[
            ...today.map((item) => {
              const chip = agendaChip(item, now.getTime());
              return {
                id: item.id,
                title: nodeText(item.title),
                meta: item.meta,
                to: item.to,
                urgency: (item.tone === 'red' ? 'now' : item.tone === 'accent' ? 'now' : 'soon') as 'now' | 'soon',
                action: <StatusChip label={chip.label} tone={chip.tone} />,
              };
            }),
            ...upcoming.map((item) => {
              const chip = agendaChip(item, now.getTime());
              return {
                id: item.id,
                title: nodeText(item.title),
                /* r351 A2 (Q3): the DUE chip carries the deadline — the
                   relative-date meta stays on TODAY's rows only. */
                to: item.to,
                urgency: 'later' as const,
                action: <StatusChip label={chip.label} tone={chip.tone} />,
              };
            }),
            ...exams.map((item) => {
              const chip = agendaChip(item, now.getTime());
              return {
                id: item.id,
                title: nodeText(item.title),
                meta: item.meta,
                to: item.to,
                /* r307 (audit 1-D #7): urgency triage — an exam whose window
                   has NOT opened yet reads `soon` (the calm dot + «قريبًا»),
                   not the urgent `now`. Only an already-open window keeps
                   `now`. The meta line stays honest either way («يفتح باب
                   الاختبار…»), but the dot no longer overstates it. */
                urgency: (item.whenMs > Date.now() ? 'soon' : 'now') as 'now' | 'soon',
                action: <StatusChip label={chip.label} tone={chip.tone} />,
              };
            }),
          ]}
          emptyState={
            /* R319 (c2-G1): the bare «راحة» prose is now a HATCHED EMPTY
               CELL — the sheet's reserved-but-empty region (§B2). */
            <EmptyCell
              label={liveHidden ? 'الآن' : 'راحة'}
              note={liveHidden ? 'لا شيء آخر اليوم. محاضرتك الجارية في الأعلى.' : 'لا التزامات اليوم.'}
            />
          }
        />
      </section>

      {/* الخطوة التالية (P20): one «now» card (DayLine), then what is due, then
          where to pick up. When the live class is this same course the band
          steps down so the lecture is not announced twice. */}
      {focus && (
        <DashResumeHero
          focus={focus}
          inNowCard={focus.kind === 'lecture'
            && liveSlot?.to === `/student/courses/${focus.offeringId}`}
        />
      )}

      <section aria-label={words.provider ? 'الدفعة' : 'الفصل الدراسي'} className="dash-section" ref={semesterLife} data-life-reveal="meter">
          <SectionBar
            title={<KineticHeading text={words.provider ? 'الدفعة' : 'الفصل الدراسي'} />}
            meta={<bdi className="r319s-mono" dir="ltr">{d.term.code}</bdi>}
          />
          <div className="r319s-term">
            <SemesterRuler
              startsAt={d.term.startsAt}
              endsAt={d.term.endsAt}
              progressPct={termPct}
            />
          </div>
        </section>



      {/* التعلّم — the workspace band (R304): مقرّراتك carries the main
          column (in-progress first), the gaps rail sits beside it.
          Honest states everywhere: pending → row skeletons; error →
          quiet retry row; empty → the HATCHED EmptyCell (§B2 — a bare
          «لا شيء بعد» is never the resting state of a sheet region).
          Every gap row with a recommendation is a WHOLE-ROW
          link — the matrix page's سدّ الفجوة contract, now one voice
          across both surfaces. */}
      <div className="grid-2-1" ref={learnLife} data-life-reveal="children">
        {/* r413 W5 — born OPEN. The page's learning body (courses, gaps,
            grades) sat folded into four 44px bars: the dashboard read as
            an empty sheet. The learning band is a plain region now — the
            SectionBar inside already names it and carries its count and
            its door, so a disclosure summary repeated that head. */}
        <section aria-label={words.provider ? 'دوراتك الحالية' : 'مقرّراتك الحالية'} className="dash-panel">
            <SectionBar
              title={<KineticHeading text={words.provider ? 'دوراتك' : 'مقرّراتك'} />}
              meta={
                !enrollments.isPending && !enrollments.isError && sortedEnrollments.length > 0 ? (
                  <BarCount
                    n={sortedEnrollments.length}
                    srLabel={countAr(sortedEnrollments.length, ['تسجيل نشط واحد', 'تسجيلان نشطان', 'تسجيلات نشطة', 'تسجيلاً نشطاً'])}
                  />
                ) : undefined
              }
              action={<Link to="/student/courses" className="btn ghost sm">{words.provider ? 'الدورات' : 'المقرّرات'}</Link>}
            />
            {enrollments.isPending ? (
              <ListSkeleton rows={2} />
            ) : enrollments.isError ? (
              <div className="ledger-row ledger-row-flat" role="alert">
                <span className="ledger-lead"><b>{words.provider ? 'دوراتك' : 'مقرّراتك'}</b></span>
                <span className="ledger-what">
                  {words.provider ? 'تعذَّر تحميل دوراتك.' : 'تعذَّر تحميل مقرّراتك.'}{' '}
                  <button type="button" className="btn ghost sm" onClick={() => enrollments.refetch()}>إعادة المحاولة</button>
                </span>
              </div>
            ) : sortedEnrollments.length === 0 ? (
              /* R319 (c2-G1): the actionable empty — hatched cell + the
                 catalog link as its ONE action. */
              <EmptyCell
                label={words.provider ? 'لا دورات بعد' : 'لا مقرّرات بعد'}
                note={words.provider ? 'لا تظهر تسجيلات في دوراتك بعد. دليل الدورات يعرض ما يقدّمه المركز.' : 'لا تظهر تسجيلات في مقرّراتك بعد. دليل المقرّرات يعرض ما تقدّمه كلّيّتك.'}
                action={<Link to="/student/catalog" className="btn ghost sm">{words.provider ? 'دليل الدورات' : 'دليل المقرّرات'}</Link>}
              />
            ) : (
              <RowList aria-label={words.provider ? 'قائمة دوراتك' : 'قائمة مقرّراتك'}>
                {sortedEnrollments.map((e) => <DashCourseRow key={e.id} e={e} />)}
              </RowList>
            )}
        </section>

        <section aria-label="فجوات الإتقان" className="dash-panel">
            <SectionBar
              title={<KineticHeading text="فجوات الإتقان" />}
              action={<Link to="/student/matrix" className="btn ghost sm">المصفوفة</Link>}
            />
            {gaps.isPending ? (
              <ListSkeleton rows={2} />
            ) : gaps.isError ? (
              <div className="ledger-row ledger-row-flat" role="alert">
                <span className="ledger-lead"><b>فجوات</b></span>
                <span className="ledger-what">
                  تعذَّر تحميل فجواتك.{' '}
                  <button type="button" className="btn ghost sm" onClick={() => gaps.refetch()}>إعادة المحاولة</button>
                </span>
              </div>
            ) : topGaps.length === 0 ? (
              <EmptyCell
                label="لا فجوات بعد"
                note="لا فجوات مكتشفة بعد. أجب عن نقاط التفاعل في محاضراتك لترسم خريطة إتقانك."
              />
            ) : (
              <RowList aria-label="فجوات الإتقان">
                {topGaps.map((g) => (
                  g.recommendedLectureId ? (
                    <RowItem
                      key={g.conceptId}
                      to={`/student/lectures/${g.recommendedLectureId}`}
                      leading={<Icon icon={AlertCircle} size={16} className="text-warning-ink" />}
                      title={g.conceptName}
                      meta={<>{g.courseName} · <Num className="dash-gap-pct">{formatPctValue(g.level * 100, 0)}</Num></>}
                      trailing={
                        <span className="dash-gap-side">
                          <MasteryCells
                            mastery={g.level}
                            ariaLabel={`إتقان ${g.conceptName}: ${formatInt(Math.round(g.level * 100))}%`}
                          />
                          <span className="btn outline sm pf-chip"><Icon icon={Play} size={16} />سدّ الفجوة</span>
                        </span>
                      }
                    />
                  ) : (
                    <RowItem
                      key={g.conceptId}
                      leading={<Icon icon={AlertCircle} size={16} className="text-warning-ink" />}
                      title={g.conceptName}
                      meta={<>{g.courseName} · <Num className="dash-gap-pct">{formatPctValue(g.level * 100, 0)}</Num></>}
                      trailing={
                        <span className="dash-gap-side">
                          {/* P2.5 — the concept's mastery as the 0–4 cell
                              scale (the matrix register, in the row). */}
                          <MasteryCells
                            mastery={g.level}
                            ariaLabel={`إتقان ${g.conceptName}: ${formatInt(Math.round(g.level * 100))}%`}
                          />
                          <span className="r305s-chip"><span className="r305s-chip-dot" aria-hidden="true" />بلا توصية</span>
                        </span>
                      }
                    />
                  )
                ))}
              </RowList>
            )}
        </section>
      </div>

      {/* الحالة — the momentum strip (r220 facts, r365 register): the
          reference-labeled rule classifies the band as the page's metadata
          register; the KpiBand below replaces the StatLine era. R319
          (c2-G1): the KPI block's summary instrument — the indicators
          under the band (P2.5): GradeBars (the graded works' real
          distribution, the student's own band marked). The former
          «أسبوع الدراسة» StreakTicks cell is retired with its component:
          no daily-study datum exists in the API, so the row could only
          ever print seven empty hairline boxes — a widget that reads
          broken, not honest. */}
      <section aria-labelledby="student-study-summary" className="dash-momentum" ref={momentumLife} data-life-reveal="children">
        <h2 id="student-study-summary" className="r305s-rule-labeled">ملخّص دراستك</h2>
        {/* r365 — the KPI-band register: huge numerals + flat delta flags
            in hairline cells (the reference's KPI grammar). The facts,
            order and honest-empty register are unchanged from the
            StatLine era; the flags only ride REAL directions. */}
        <KpiBand items={momentumKpis} label="ملخّص دراستك" />
        {/* r404 W2: «انتظام الدراسة» — the ribbon instrument: a drawn
            ring + a ten-tick strip carrying the SAME real attendance
            datum (never a fabricated week); its honest-empty register
            (— + «لا سجلات») mirrors the KPI cell it sits beside. */}
        <section aria-label="سجلّ الحضور الشخصي" className="r404-ribbon">
          <div
            className="r404-ribbon-ring"
            role="img"
            aria-label={d.kpi.attendancePct !== null
              ? `سجلّ الحضور الشخصي: ${formatPctValue(d.kpi.attendancePct, 0)}`
              : 'سجلّ الحضور الشخصي: لا سجلات حضور بعد'}
          >
            <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false"> {/* allow-emoji: the attendance ring is chart-class media (role=progressbar + real data), not iconography */}
              <circle className="r404-ring-track" cx="36" cy="36" r="31" />
              <circle
                className="r404-ring-fill"
                cx="36" cy="36" r="31"
                pathLength={100}
                style={{
                  strokeDasharray: 100,
                  strokeDashoffset: 100 - (d.kpi.attendancePct ?? 0),
                }}
              />
            </svg>
            <span className="r404-ribbon-num" dir="ltr">
              {d.kpi.attendancePct !== null ? <CountIn value={d.kpi.attendancePct} /> : '—'}
              {d.kpi.attendancePct !== null && <span className="r404-ribbon-unit">٪</span>}
            </span>
          </div>
          <div className="r404-ribbon-body">
            <span className="r404-ribbon-title">سجلّ الحضور الشخصي</span>
            <span className="r404-ribbon-note">
              {d.kpi.attendancePct === null ? 'لا سجلات حضور بعد.' : words.provider ? 'النسبة من كامل سجلّك، لا من الدفعة المعروضة فقط.' : 'النسبة من كامل سجلّك، لا من الفصل المعروض فقط.'}
            </span>
            <div className="r404-ribbon-ticks" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <span
                  key={i}
                  className="r404-tick"
                  data-on={(d.kpi.attendancePct ?? 0) >= (i + 1) * 10 ? 'true' : 'false'}
                  style={{ ['--r404-tick-i' as string]: i }}
                />
              ))}
            </div>
          </div>
        </section>
        <details className="dash-disclosure" open>
          <summary>توزيع الدرجات</summary>
          {/* r351 A2 (Q3): the AVG CourseBar retired — it re-printed the
              «إنجاز المقرّرات» KPI's exact datum one section earlier.
              The student-experience pass retires the data-less StreakTicks
              beside it: the disclosure now carries the ONE real instrument,
              and the honest empty cell when nothing is graded yet. */}
          <div className="dash-indicators">
            {gradeDist ? (
              <div className="dash-indicator">
                <span className="ind-microlabel">توزيع درجاتك</span>
                <GradeBars
                  bands={gradeDist.counts}
                  ownIndex={gradeDist.ownIndex}
                  ariaLabel={`توزيع درجاتك على ${formatInt(gradedScores.length)} عمل مُقيَّم`}
                />
              </div>
            ) : (
              <EmptyCell
                label="لا درجات مُقيَّمة بعد"
                note={words.provider ? 'يظهر توزيع درجاتك هنا بعد أول عمل يُقيّمه مدرّب الدورة.' : 'يظهر توزيع درجاتك هنا بعد أول عمل يُقيّمه أستاذ المقرّر.'}
              />
            )}
          </div>
        </details>
      </section>

      {/* P2.5 — the AI assistant entry: a quiet hairline row (the §R325.c
          hatch hover is its only flourish) pointing at the assistant the
          sidebar already carries. The mono AI mark is the route's own
          badge identity (nav.ts), never a new colour. */}
      <section aria-label="المساعد الذكي" className="dash-ai" ref={aiLife} data-life-reveal="children">
        <Link to="/student/ai" className="dash-ai-row">
          <span className="dash-ai-mark" dir="ltr" aria-hidden="true">AI</span>
          <span className="dash-ai-body">
            <b>المساعد الذكي</b>
          </span>
          <Icon icon={ArrowLeft} size={16} />
        </Link>
      </section>

      {/* r351 A2 (Q3): the «أسبوعك القادم» section is RETIRED — three
          time surfaces lived on one screen (today's agenda, the week
          strip, next week's list). The week strip carries the glance;
          the calendar page owns everything beyond today. */}
      </PageFrame>
    </div>
  );
}
