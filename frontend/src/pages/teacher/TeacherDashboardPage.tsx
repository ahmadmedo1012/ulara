import { useState, useMemo } from 'react';
import { tripoliDayKey } from '../../lib/calendar';
import { tripoliClock } from '../../components/schedule/tripoliClock';
import { useUpcomingSessions, type UpcomingSession } from '../../hooks/useUpcomingSessions';
import { useTenantWords } from '../../hooks/useTenantWords';
import { Link } from 'react-router-dom';
import {
  Users,
  AlertTriangle, FileText, Bell,
  CheckCircle2, Filter, Activity, Microscope,
  ClipboardCheck, Calendar, Presentation, Upload, ListChecks,
  type LucideIcon,
} from 'lucide-react';
import { Card, UserAvatar } from '../../components/primitives';
import { ErrorState, EmptyState, ChartSkeleton, ListSkeleton } from '../../components/primitives/States';
import {
  PageFrame, PageHeader, SectionHeader, RowList, RowItem, TodayList, FilterBar,
} from '../../components/patterns';
/* R359 (A3 · W2-c) — the sheet grammar joins the dashboard: the
 * StatLine's four stats re-key onto the KpiBand (the dimension-string
 * register — huge mono numerals, count-in, honest-empty) and the
 * trend chart rides a framed SheetSection. The queue/today/feed
 * surfaces keep their frozen pattern registers (RowList/TodayList). */
import { KpiBand, SheetSection } from '../../components/patterns';
import '../../styles/teacher/ds-core.css'; // R305 DS: §0 hr- primitives + §A tqd- deltas (mounted via .hr-scope)
/* R332 W11 — the dashboard grammar bridge (styles/landing/inner.css §W11):
 * the [nn] section-index chips (.w11-idx) this page mounts in its
 * SectionHeader/Card titles — the r319 student sheet's SectionBar
 * register, self-contained because this page never loads that sheet. */
import '../../styles/landing/inner.css';
import { ChartFrame } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale,
  PointElement, LineElement, Filler, Tooltip, Legend,
} from 'chart.js';
import { cartesianOptions, chartColors, useChartThemeKey } from '../../lib/chartTheme';
import {
  useTeacherDashboard,
  useTeacherOfferings,
  usePendingSubmissions,
  useResearchQueue,
  type TeacherDashboard,
  type TeacherOffering,
} from '../../hooks/useResources';
import { countAr, formatRelativeAr, WEEKDAY_NAMES_AR } from '../../lib/format';
import { ROUTES } from '../../lib/routes';
import { tripoliWeekday } from '../../lib/calendar';
import { formatDate, formatNum } from '../../utils/numbers';
/* r420b slice 1 — home-hero life (response tier only): kinetic section
   headings + the attendance arc drawing itself in the header seat
   (its sheet: styles/teacher/hero-ring.css, the student ribbon's draw
   grammar on the LIFE spring tokens). */
import { KineticHeading } from '../../components/kinetic/KineticHeading';
import { CountIn } from '../../components/motion/CountIn';
import '../../styles/teacher/hero-ring.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

type FeedFilter = 'all' | 'submissions' | 'research' | 'attendance';

const FILTER_OPTIONS: Array<{ value: FeedFilter; label: string }> = [
  { value: 'all', label: 'الكل' },
  { value: 'submissions', label: 'تسليمات' },
  { value: 'research', label: 'بحوث' },
  { value: 'attendance', label: 'حضور' },
];

const KIND_ICON: Record<'submissions' | 'research' | 'attendance', LucideIcon> = {
  submissions: FileText,
  research: Microscope,
  attendance: AlertTriangle,
};
/* The action names what clicking actually does (mission H) — a generic
 * "مراجعة" on every row hides the destination. The attendance action
 * names the recording form it opens (/teacher/attendance) — no log
 * view exists, so a "عرض السجل" label promised a page that isn't
 * there. */
const KIND_ACTION: Record<'submissions' | 'research' | 'attendance', string> = {
  submissions: 'تقييم التسليم',
  research: 'مراجعة البحث',
  attendance: 'تسجيل الحضور',
};
/* Visual weight follows the action's kind — decision > review >
 * informational: grading a submission is the teacher's decision queue
 * (primary), reviewing research is a read-then-decide flow (outline),
 * recording attendance is an informational form (ghost). The old
 * all-primary row made every action shout equally. */
const KIND_ACTION_CLASS: Record<'submissions' | 'research' | 'attendance', string> = {
  submissions: 'btn primary sm',
  research: 'btn outline sm',
  attendance: 'btn ghost sm',
};

/* countAr + formatRelativeAr live in lib/format.ts (wave 9-a). */

/**
 * Trend drawability floor (A6 P2, 22-a). The 6-week window comes back
 * with 5/6 weeks null server-side early in a term; a line chart with a
 * single non-null point renders one floating dot that reads as a
 * rendering bug (VLM flagged it on desktop, mobile AND dark). A series
 * needs ≥2 non-null points to draw a trend — exported for the unit
 * suite.
 */
export function trendCoverage(trend: TeacherDashboard['trend']): {
  /** True when at least one series has ≥2 non-null points. */
  drawable: boolean;
  /** Weeks with any recorded value (grade OR attendance). */
  weeksRecorded: number;
} {
  const safeTrend = trend ?? [];
  const gradePoints = safeTrend.filter((t) => t.avgGradePct !== null).length;
  const attendancePoints = safeTrend.filter((t) => t.attendancePct !== null).length;
  return {
    drawable: gradePoints >= 2 || attendancePoints >= 2,
    weeksRecorded: safeTrend.filter((t) => t.avgGradePct !== null || t.attendancePct !== null).length,
  };
}

/* ─── r164-h: the teacher home's daily-work trio (pure decisions) ── */

/** One slot of the today strip — composed client-side from the SAME
 * /teacher/me/offerings schedule the weekly Schedule page renders (the
 * backend needs no new endpoint: the data already rides the offering
 * rows; composing here is the smaller surface). */
export interface TodaySlot {
  key: string;
  offeringId: string;
  courseName: string;
  courseCode: string;
  room: string | null;
  startTime: string;
  endTime: string;
  cancelled?: boolean;
}

/** "HH:MM" → minutes-since-midnight (the wire format ScheduleSlot
 * stores; a malformed value degrades to 0 — never a NaN sort). */
function slotMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  const h = Number(parts[0]) || 0;
  const m = Number(parts[1]) || 0;
  return h * 60 + m;
}

/**
 * Today's schedule slots across ALL of the teacher's offerings, sorted
 * by start time — the dashboard's today strip. `now` decides which
 * weekday is "today" (dayOfWeek uses the Date#getDay() convention,
 * 0=Sunday — pinned in schema.prisma and TeacherSchedulePage).
 * Pure + exported for the unit suite.
 */
export function todaySlots(
  offerings: ReadonlyArray<TeacherOffering>,
  now: Date = new Date(),
): TodaySlot[] {
  const dow = tripoliWeekday(now);
  const slots: TodaySlot[] = [];
  for (const o of offerings) {
    for (const slot of o.schedule) {
      if (slot.dayOfWeek !== dow) continue;
      slots.push({
        key: `${o.id}:${slot.id}`,
        offeringId: o.id,
        courseName: o.course.name,
        courseCode: o.course.code,
        room: slot.room ?? o.room ?? null,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    }
  }
  slots.sort((a, b) => slotMinutes(a.startTime) - slotMinutes(b.startTime));
  return slots;
}

/** Today's weekly slots plus today's dated run sessions (Tripoli day).
 * A run meets on its dated sessions: on a day that has one, it replaces that
 * run's weekly slot, as the learner's agenda does. A cancelled one stays in
 * the list, marked, so the weekly slot does not come back. */
export function withDatedToday(slots: TodaySlot[], sessions: UpcomingSession[], now: Date = new Date()): TodaySlot[] {
  const today = tripoliDayKey(now);
  const dated = sessions
    .filter((s) => tripoliDayKey(s.startsAt) === today)
    .map((s) => ({
      key: `session:${s.id}`,
      offeringId: s.offeringId,
      courseName: s.courseName,
      courseCode: s.courseCode,
      room: s.room ?? s.facilityName,
      startTime: tripoliClock(s.startsAt),
      endTime: tripoliClock(s.endsAt),
      cancelled: s.status === 'CANCELLED',
    }));
  const replaced = new Set(dated.map((d) => d.offeringId));
  return [...slots.filter((w) => !replaced.has(w.offeringId)), ...dated].sort((a, b) => slotMinutes(a.startTime) - slotMinutes(b.startTime));
}

/** Where a slot stands relative to `now` — the strip's «جارٍ الآن» /
 * «انتهت» markers. Pure + exported for the unit suite. */
export function slotPhase(slot: TodaySlot, now: Date = new Date()): 'done' | 'ongoing' | 'upcoming' {
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes >= slotMinutes(slot.endTime)) return 'done';
  if (minutes >= slotMinutes(slot.startTime)) return 'ongoing';
  return 'upcoming';
}

/** The top at-risk students for the home shortcuts — the /teacher/risks
 * endpoint already returns worst-first (riskScore ascending: 100=OK,
 * 0=CRITICAL), so this is the honest take cap. Pure + exported for tests. */
/* r351 A2 (Q3): AT_RISK_SHORTCUT_TAKE + topRisks retired with the
   shortcuts section (the intelligence page owns the risk board). */

/* Same labels as TeacherIntelligencePage's risk rows (the intelligence
 * page keeps its own edge/ink maps local — the label vocabulary is the
 * shared contract, mirrored here rather than coupled). */
/* r351 A2 (Q3): RISK_LABEL/RISK_TONE retired with the at-risk
   shortcuts section (the feed + the intelligence page own the signals;
   the roster keeps its own risk chips). */

/* r420b slice 1 — the teacher hero's ONE drawing instrument: the
   attendance arc in the PageHeader actions seat. It mirrors the
   student home's radiation ribbon datum-for-datum (the SAME real
   attendancePct both homes draw — here d.kpi.attendancePct, the KPI
   band's «الحضور» seat): the stroke draws once on first paint to the
   datum and the centre numeral counts in beside it. Honest-empty:
   no records → the empty track, a «—» centre, and the aria line says
   «لا سجلات» — never a fabricated arc. */
export function TeacherAttendanceRing({ attendancePct }: { attendancePct: number | null }) {
  const pct = attendancePct === null ? null : Math.min(100, Math.max(0, attendancePct));
  return (
    <div
      className="td-hero-ring"
      role="img"
      aria-label={pct === null
        ? 'الحضور: لا سجلات بعد'
        : `الحضور: ${formatNum(pct, { maximumFractionDigits: 1 })} في المئة`}
    >
      <span className="td-hero-ring-seat" aria-hidden="true">
        <svg className="td-hero-ring-svg" viewBox="0 0 48 48" focusable="false"> {/* allow-emoji: the hero attendance arc is chart-class media (real data), not iconography */}
          <circle className="td-hero-ring-track" cx="24" cy="24" r="20" />
          <circle
            className="td-hero-ring-fill"
            cx="24"
            cy="24"
            r="20"
            pathLength={100}
            style={{ strokeDasharray: 100, strokeDashoffset: 100 - (pct ?? 0) }}
          />
        </svg>
        <span className="td-hero-ring-num" dir="ltr">
          {pct !== null ? (
            <>
              <CountIn value={pct} />
              <span className="td-hero-ring-unit">٪</span>
            </>
          ) : '—'}
        </span>
      </span>
      <span className="td-hero-ring-label" aria-hidden="true">الحضور</span>
    </div>
  );
}

export function TeacherDashboardPage() {
  const words = useTenantWords();
  const [filter, setFilter] = useState<FeedFilter>('all');
  const dash = useTeacherDashboard();
  // Remounts the chart canvas when the light/dark theme flips.
  const themeKey = useChartThemeKey();
  // r348 (the dead-left-half fix): the header's inline-end status strip
  // seats the ONE next commitment of today beside the follow-up chip.
  // The offerings query is shared with TodayLectures below (react-query
  // dedupes — one request), and the hook rides BEFORE the early returns
  // so the mirror frames keep one hook order.
  const offsQ = useTeacherOfferings();
  const datedQ = useUpcomingSessions('TRAINER');
  /* r390 (B0-6, the wrong-turn fix): the review KPIs count the SAME
   * rows their target pages list — the grading seat rides
   * /teacher/me/pending-submissions (the exact queue /teacher/assignments
   * walks) and the research seat rides /research/queue's awaiting-review
   * rows (the tabs /teacher/research lists). Every signal now lands on a
   * list that contains it; kpi.needsReview (submissions + papers, one
   * mixed total) retires from the FE — its one link could only ever
   * contain half of what it counted. */
  const pendingQ = usePendingSubmissions();
  const researchQ = useResearchQueue();
  const submissionsPending = pendingQ.data?.length ?? 0;
  const papersPending = (researchQ.data ?? []).filter(
    (p) => p.status === 'CHECKS_PASSED' || p.status === 'CHECKS_FAILED',
  ).length;

  const visible = useMemo(() => {
    const feed = dash.data?.feed ?? [];
    return filter === 'all' ? feed : feed.filter((f) => f.kind === filter);
  }, [dash.data, filter]);

  const filterCounts = useMemo(() => {
    const feed = dash.data?.feed ?? [];
    return {
      all: feed.length,
      submissions: feed.filter((f) => f.kind === 'submissions').length,
      research: feed.filter((f) => f.kind === 'research').length,
      attendance: feed.filter((f) => f.kind === 'attendance').length,
    } as Record<FeedFilter, number>;
  }, [dash.data]);

  // The header's next-commitment block (r348): the first slot whose
  // phase isn't «done» — an ongoing lecture reads «جارٍ الآن», an
  // upcoming one reads «التالية». Composed from the SAME schedule the
  // [02] strip renders; nothing here is fabricated, and an empty day
  // renders no block at all (the chip keeps the strip alone).
  const now = new Date();
  const allSlots = offsQ.data ? withDatedToday(todaySlots(offsQ.data, now), datedQ.sessions, now) : [];
  const nextSlot = allSlots.find((s) => !s.cancelled && slotPhase(s, now) !== 'done') ?? null;

  if (dash.isPending) {
    /* r242 (Superlist composition): the loading frame mirrors what lands —
     * header → stat line zone → two queue surfaces → the chart card. */
    return (
      <div className="hr-scope td-dashboard">
        <PageFrame aria-busy="true" aria-live="polite">
          <PageHeader title={words.provider ? 'لوحة المدرّب' : 'لوحة الأستاذ'} icon={Presentation} description="جارٍ تحضير لوحتك…" />
          <div className="grid-2-1 td-workboard">
            <RowList loading aria-label="طابور التصحيح" />
            <RowList loading aria-label="محاضرات اليوم" />
          </div>
          <RowList loading aria-label="ملخص نشاط التدريس" />
          <Card title="اتجاه الأداء والحضور">
            <ChartSkeleton height={240} />
          </Card>
        </PageFrame>
      </div>
    );
  }
  if (dash.isError || !dash.data) {
    return (
      <div className="hr-scope td-dashboard">
        <PageFrame>
          <PageHeader title={words.provider ? 'لوحة المدرّب' : 'لوحة الأستاذ'} icon={Presentation} />
          <ErrorState
            message={words.provider ? 'تعذَّر تحميل لوحة المدرّب' : 'تعذَّر تحميل لوحة الأستاذ'}
            error={dash.error}
            onRetry={() => dash.refetch()}
          />
        </PageFrame>
      </div>
    );
  }

  const d = dash.data;
  // Build the shared chart options ONCE per render (each cartesianOptions()
  // call resolves CSS custom properties — it is not free).
  const baseOpts = cartesianOptions({ legend: true });

  // A6 P2 (22-a): a series needs ≥2 non-null points to draw a trend.
  // Below that floor the canvas is replaced by the platform empty-state
  // grammar — a lone dot on an empty grid read as a rendering bug, not
  // as "not enough data yet". The sr-only data table feeds both branches.
  const coverage = trendCoverage(d.trend);

  return (
    /* r242 — the Superlist composition (patterns contract, r210):
     * PageFrame → PageHeader → StatLine → the work queue (grading first,
     * today's lectures beside it) → at-risk shortcuts → the trend chart →
     * the feed behind a FilterBar. No KPI wall: the numbers ride one
     * flat line, the ROWS carry the day's work. */
    /* R305 DS: the .hr-scope wrapper (display:contents) declares
     * the ember tokens + the §A tqd- deltas for this surface. */
    <div className="hr-scope td-dashboard">
    <PageFrame>
      <PageHeader
        title={<KineticHeading text={words.provider ? 'لوحة المدرّب' : 'لوحة الأستاذ'} />}
        icon={Presentation}
        actions={<TeacherAttendanceRing attendancePct={d.kpi.attendancePct} />}
        meta={
          /* r390 (before#2, the header cluster): the date line, the ONE
           * next commitment and the follow-up chip travel TOGETHER under
           * the title — one island, not three loose ones around the h1
           * (the chip used to float alone at the far edge). The KPI band
           * is then the first content row. An empty day keeps the date +
           * chip alone — nothing is fabricated. */
          <span className="td-hero-meta">
            <span className="td-hero-date">
              {WEEKDAY_NAMES_AR[tripoliWeekday(new Date())]} · {formatDate(new Date(), { day: 'numeric', month: 'long' })}
            </span>
            {nextSlot && (
              /* r391 — the next commitment is a TIME: the course title is
               * already the first row of today's list directly below, so
               * spelling it twice only spent the dashboard's budget. */
              <bdi className={`td-hero-next${slotPhase(nextSlot, now) === 'ongoing' ? ' td-hero-next--live' : ''}`}>
                {nextSlot.startTime} — {nextSlot.endTime}
              </bdi>
            )}
            {/* r391 — the header chip retires: its count is the filter
                bar's «الكل» total three rows below, and the dashboard's
                word budget has to buy work rows, not a repeated number. */}
          </span>
        }
      />

      <nav className="td-work-links" aria-label="أدوات التدريس">
        <Link to={ROUTES.teacherAttendance} className="btn ghost sm" aria-label="الحضور والغياب">
          <Icon icon={ClipboardCheck} size={16} /> الحضور
        </Link>
        <Link to={ROUTES.teacherMaterials} className="btn ghost sm">
          <Icon icon={Upload} size={16} /> الملفات التعليمية
        </Link>
        <Link to={ROUTES.teacherGrades} className="btn ghost sm">
          <Icon icon={ListChecks} size={16} /> {' '}{words.provider ? 'درجات المتدرّبين' : 'درجات الطلاب'}
        </Link>
      </nav>

      {/* r425 FS3 — «العمل الآن»: the day's ONE decision strip above
          the work board. It answers «what needs my pen/caution right
          now» in a single calm line composed from data already in
          flight (pending submissions + awaiting-review papers + the
          feed's attendance rows): counts link to the exact queues
          their KPI seats count, so the strip never promises a page
          that disagrees with its number. Zero work renders nothing —
          the board below still opens on its honest-empty win. */}
      <WorkNowStrip
        submissions={submissionsPending}
        papers={papersPending}
        attendanceAlerts={visibleAttendanceAlerts(d.feed)}
      />

      {/* ── r164-h trio, recomposed r242 — actionable first: the
          pending-grading queue (the work that waits on the teacher's
          pen) + today's schedule strip, then the at-risk shortcuts.
          All three consume data already in flight — the queue rides the
          dashboard aggregate, the strip composes /me/offerings, the
          shortcuts ride /teacher/risks. */}
      <div className="grid-2-1 td-workboard">
        <section aria-label="طابور التصحيح">
          {/* W11: the [nn] index chips ride the section titles — the same
              gutter grammar the student dashboard's SectionBar speaks. */}
          <PendingGradingQueue entries={d.pendingGrading} showShortcut={submissionsPending === 0} />
        </section>
        {/* r390 (before#1, the dead rail): today's schedule is a work-
            board ROW, not a collapsed disclosure — the closed <details>
            reserved an empty rail beside the queue at 1440 and ended the
            390 screen on a lone ◀ affordance. Only performance analytics
            stays a disclosure (it may stay closed). */}
        <TodayLectures />
      </div>

      <KpiBand className="teacher-overview"
        items={[
          /* r391 — the band drops its ``caption`` row (each caption only
           * repeated the label below it) and keeps ONE delta per seat:
           * the budget counts every word a teacher reads before the
           * work rows, and a repeated label is not information. */
          {
            label: words.provider ? 'متدرّبو شعبك' : 'طلاب شعبك',
            value: d.kpi.studentCount,
          },
          {
            label: 'متوسط درجات التسليم',
            value: d.kpi.avgGradePct ?? 0,
            unit: '٪',
            delta: d.kpi.avgGradePct === null ? 'لا تقييمات' : undefined,
            deltaTone: d.kpi.avgGradePct === null || d.kpi.avgGradePct >= 70 ? 'neutral' : 'warning',
            empty: d.kpi.avgGradePct === null,
          },
          {
            label: 'حضور شعبك',
            value: d.kpi.attendancePct ?? 0,
            unit: '٪',
            delta: d.kpi.attendancePct === null ? 'لا سجلات' : undefined,
            deltaTone: d.kpi.attendancePct === null || d.kpi.attendancePct >= 75 ? 'neutral' : 'warning',
            empty: d.kpi.attendancePct === null,
          },
          {
            label: 'تسليمات بانتظار التصحيح',
            value: submissionsPending,
            delta: submissionsPending === 0 ? 'لا انتظار' : undefined,
            deltaTone: submissionsPending === 0 ? 'positive' : 'warning',
            empty: pendingQ.isPending || pendingQ.isError,
            to: '/teacher/assignments',
          },
          {
            label: 'بحوث للمراجعة',
            value: papersPending,
            delta: papersPending === 0 ? 'لا انتظار' : undefined,
            deltaTone: papersPending === 0 ? 'positive' : 'warning',
            empty: researchQ.isPending || researchQ.isError,
            to: '/teacher/research',
          },
        ]}
      />

      {/* r351 A2 (Q3): the at-risk shortcuts section is RETIRED — its
          signals ride the follow-ups feed above (absence rows) and the
          intelligence page owns the full board. One actionable surface
          per signal. */}

      {/* Performance + attendance trend — real 6-week data, wrapped for
          screen readers (aria-label + sr-only data table, audit 0-f).
          R359: the chart rides the [01] PERFORMANCE TREND frame (the
          ChartFrame stays — the section is the paper around it).
          r390 (before#1): the disclosure now carries ONLY the chart (the
          feed moved out — the screen ends on content, never on a closed
          row), and its summary names what it holds. */}
      {/* r405 W5: open by default — the trend is the page's one visual; a
          dashboard whose only chart is born folded shows a 47px stub. */}
      <details className="dash-disclosure" open>
        <summary>الأداء</summary>
        <SheetSection title={<KineticHeading text="الأداء والحضور" />}>
          {!coverage.drawable ? (
            <>
              <EmptyState
                icon={Activity}
                title="لا تتوفّر بيانات كافية بعد لرسم الاتجاه"
                description={
                  coverage.weeksRecorded === 0
                    ? 'لم يُسجَّل أي أسبوع حتى الآن. يُرسم المخطط تلقائياً بعد اكتمال أسبوعين على الأقل.'
                    : `${countAr(coverage.weeksRecorded, ['أسبوع واحد مسجَّل', 'أسبوعان مسجَّلان', 'أسابيع مسجَّلة', 'أسبوعاً مسجَّلاً'])} حتى الآن. يُرسم المخطط تلقائياً بعد اكتمال أسبوعين على الأقل.`
                }
              />
              {/* r351 A2 (Q3): the not-enough-data fallback keeps its
                  one honest line — the sr table retired with the chart's
                  own table above. */}
              <div className="visually-hidden">
                <p>لا تتوفّر بيانات كافية بعد لرسم المخطط الخطي.</p>
              </div>
            </>
          ) : (
            <ChartFrame
              ariaLabel="مخطط خطي لمتوسط الأداء ونسبة الحضور خلال الأسابيع الستة الماضية"
              summary="اتجاه أسبوعي."
              height={240}

            >
              <Line
                key={themeKey}
                data={trendChartData(d.trend)}
                options={{
                  ...baseOpts,
                  scales: {
                    ...baseOpts.scales,
                    y: { ...baseOpts.scales!.y, min: 0, max: 100 },
                  },
                } as unknown as never}
              />
            </ChartFrame>
          )}
        </SheetSection>
      </details>

      {/* r390 (before#1): the follow-up stream is CONTENT — it closes the
          work board (the screen ends on rows, not on a disclosure), and
          the header chip counts exactly these filtered rows. */}

      {/* Filter toolbar — the FilterBar pattern (r210): one calm row,
          pills keep their aria-pressed state, the full-notifications
          link rides the trailing slot. */}
      <FilterBar
          filters={
            <div className="flex items-center gap-2" role="group" aria-label="تصفية التيار">
              <Icon icon={Filter} size={16} className="text-subtle" aria-hidden="true" />
              {FILTER_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className={`pill${filter === o.value ? ' on' : ''}`}
                  aria-pressed={filter === o.value}
                  onClick={() => setFilter(o.value)}
                >
                  {o.label}
                  <span className="filter-pill-count">{filterCounts[o.value]}</span>
                </button>
              ))}
            </div>
          }
          trailing={
            <Link to="/teacher/alerts" className="btn ghost sm" aria-label="الإشعارات">
              <Icon icon={Bell} size={16} />
            </Link>
          }
        />

      {/* The feed — the RowList grammar: one calm surface of rows, the
          honest empty state names the win. */}
      <RowList
        aria-label="تيار المتابعة"
        empty={
          <EmptyState
            icon={CheckCircle2}
            title="لا متطلبات الآن."
            action={
              <Link to="/teacher/intelligence" className="btn outline sm">
                <Icon icon={Users} size={16} />
                {words.provider ? 'استعرض أداء دوراتك' : 'استعرض أداء مقرّراتك'}
              </Link>
            }
          />
        }
      >
        {visible.map((item) => <FeedRow key={item.id} item={item} />)}
      </RowList>

    </PageFrame>
    </div>
  );
}

function trendChartData(trend: TeacherDashboard['trend']) {
  const c = chartColors();
  const focus = typeof document === 'undefined'
    ? c.strongText
    : getComputedStyle(document.documentElement).getPropertyValue('--terminal-focus').trim() || c.strongText;
  return {
    labels: trend.map((t) => t.week),
    datasets: [
      {
        label: 'متوسط الأداء %',
        data: trend.map((t) => t.avgGradePct ?? null),
        borderColor: focus,
        backgroundColor: `color-mix(in srgb, ${focus} 12%, transparent)`,
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointBackgroundColor: focus,
        borderWidth: 2,
        spanGaps: true,
      },
      {
        /* The dash keeps the series distinct even without color. */
        label: 'الحضور %',
        data: trend.map((t) => t.attendancePct ?? null),
        borderColor: c.strongText,
        backgroundColor: `color-mix(in srgb, ${c.strongText} 8%, transparent)`,
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointBackgroundColor: c.strongText,
        borderWidth: 2,
        borderDash: [4, 3],
        spanGaps: true,
      },
    ],
  };
}

function FeedRow({ item }: { item: TeacherDashboard['feed'][number] }) {
  const Icon_ = KIND_ICON[item.kind];
  return (
    <RowItem
      leading={
        item.author ? (
          <UserAvatar
            initials={item.author.avatarInitials ?? `${item.author.firstName[0]}${item.author.lastName[0]}`}
            color={item.author.avatarColor ?? undefined}
            size={40}
          />
        ) : (
          <span className="td-feed-icon" data-kind={item.kind}>
            <Icon icon={Icon_} size={18} />
          </span>
        )
      }
      title={item.title}
      meta={
        /* r425 FS3 — the row's title names the author; the meta line
           carries what the title cannot: the course context (item.meta)
           and WHEN it happened (relative Arabic). r391 hid both as
           duplication; in the refactored home the feed is the
           follow-up stream the teacher scans top-down, and a name-only
           list forces a click per row to learn course or recency. */
        <>
          {item.meta ? <bdi>{item.meta}</bdi> : null}
          {item.when ? (
            <>
              <span aria-hidden="true"> · </span>
              <span>{formatRelativeAr(item.when)}</span>
            </>
          ) : null}
          {item.kind === 'submissions' && item.late ? (
            <>
              <span aria-hidden="true"> · </span>
              <span className="feed-late-chip">متأخر</span>
            </>
          ) : null}
        </>
      }
      trailing={
        <Link
          to={item.actionTo}
          className={KIND_ACTION_CLASS[item.kind]}
          aria-label={KIND_ACTION[item.kind]}
          title={KIND_ACTION[item.kind]}
        >
          <Icon icon={Icon_} size={16} />
        </Link>
      }
    />
  );
}

/* ═══════════ r164-h trio — recomposed r242 on the patterns ═══════════ */

/**
 * The pending-grading queue — the teacher home's first actionable
 * surface (SectionHeader + RowList, the Superlist grammar). Each row's
 * title links straight into the ONE surface that walks the full queue
 * (/teacher/assignments — actionTo travels from the backend rollup).
 * Empty state names the win, not the void: «لا انتظار — كل التسليمات
 * مُقيَّمة».
 */
function PendingGradingQueue({ entries, showShortcut }: { entries: TeacherDashboard['pendingGrading']; showShortcut: boolean }) {
  const total = entries.reduce((sum, e) => sum + e.count, 0);
  return (
    <>
      <SectionHeader
        title={<KineticHeading text="طابور التصحيح" />}
        description={undefined}
        actions={total > 0 && showShortcut ? (
          /* Fallback when the separate work queue has no summary CTA. */
          <Link to="/teacher/assignments" className="btn primary sm hr-cta">
            <Icon icon={ClipboardCheck} size={16} /> ابدأ
          </Link>
        ) : undefined}
      />
      <RowList aria-label="طابور التصحيح">
        {entries.length === 0 ? (
          /* R305 DS: the structured empty (§0 .hr-empty) — the win
           * named, its line closed by the green status chip. */
          <div className="hr-empty">
            <strong>لا انتظار — كل التسليمات مُقيَّمة</strong>
            <span>ستظهر هنا التسليمات الجديدة فور وصولها بانتظار درجتك.</span>
            <span className="hr-chip" data-tone="ok">مكتمل</span>
          </div>
        ) : (
          entries.map((e) => (
            /* r289: الصف كله الوصلة (RowItem to) — طابور التصحيح قائمة
               تنقّل بالكامل، وأرضية اللمس بعرض الصف. */
            <RowItem
              key={e.assignmentId}
              to={e.actionTo}
              leading={
                <>
                  {/* One number, spoken once. For singular and dual
                      Arabic the written-out count replaces the visible
                      numeral in the accessible name. For other counts
                      the real numeral is followed by the counted noun. */}
                  <span className="tq-num tqd-count" aria-hidden={e.count === 1 || e.count === 2 ? true : undefined}>{formatNum(e.count)}</span>
                  <span className="visually-hidden">
                    {e.count === 1 ? 'تسليم واحد' : e.count === 2 ? 'تسليمان' : e.count >= 3 && e.count <= 10 ? 'تسليمات' : 'تسليماً'}
                  </span>
                </>
              }
              title={e.title}
              meta={
                <>
                  <bdi>{e.course.code}</bdi>
                </>
              }
              /* r391 — the row title already says the work waits on the
               * teacher's pen; the trailing chip only repeated it. */
              trailing={null}
            />
          ))
        )}
      </RowList>
    </>
  );
}

/**
 * The today strip — today's ScheduleSlot entries composed client-side
 * from /teacher/me/offerings (the weekly Schedule page's own source;
 * no new backend surface), rendered as the TodayList pattern: each slot
 * marks its phase relative to now (urgency dot + sr-only label), and
 * the phase chip rides the row's trailing slot.
 */
function TodayLectures() {
  const offsQ = useTeacherOfferings();
  // Compose once per render — `new Date()` decides the weekday + phases.
  const now = new Date();
  const dated = useUpcomingSessions('TRAINER');
  const slots = offsQ.data ? withDatedToday(todaySlots(offsQ.data, now), dated.sessions, now) : [];

  return (
    <section className="td-today-board" aria-label="محاضرات اليوم">
      <SectionHeader
        title={<KineticHeading text="محاضرات اليوم" />}
        actions={
          <Link to="/teacher/schedule" className="btn ghost sm" aria-label="الجدول الأسبوعيّ">
            <Icon icon={Calendar} size={16} />
          </Link>
        }
      />
      {offsQ.isPending || (slots.length === 0 && dated.isLoading) ? (
        <ListSkeleton rows={2} />
      ) : offsQ.isError ? (
        <ErrorState message="تعذَّر تحميل جدول اليوم" error={offsQ.error} onRetry={() => offsQ.refetch()} />
      ) : slots.length === 0 && dated.isError ? (
        <ErrorState message="تعذَّر تحميل جدول اليوم" error={dated.error} onRetry={() => dated.refetch()} />
      ) : (
        <TodayList
          items={slots.map((slot) => {
            const phase = slotPhase(slot, now);
            return {
              id: slot.key,
              to: '/teacher/schedule',
              title: slot.cancelled ? `ملغاة: ${slot.courseName}` : slot.courseName,
              meta: (
                slot.cancelled
                  ? <s><bdi>{slot.startTime} — {slot.endTime}</bdi></s>
                  : <bdi>{slot.startTime} — {slot.endTime}</bdi>
              ),
              urgency: slot.cancelled ? 'later' : phase === 'ongoing' ? 'now' : phase === 'upcoming' ? 'soon' : 'later',
              /* r391 — the phase is spoken through the urgency marker's
               * accessible name; the trailing chip repeated it in a
               * second visible word on every slot. */
              action: null,
            };
          })}
          emptyState={
            <RowItem
              title="لا محاضرات اليوم"
              meta=""
              trailing={null}
            />
          }
        />
      )}
    </section>
  );
}

/* r351 A2 (Q3): AtRiskShortcuts retired with its section. */


/* ── r425 FS3 — «العمل الآن» strip (pure + exported for tests) ── */

/** Attendance alerts waiting in the follow-up feed — the caution arm
 * of the WorkNow strip. Pure: counts feed rows of the attendance
 * kind (the same rows the «حضور» filter pill counts). */
export function visibleAttendanceAlerts(
  feed: TeacherDashboard['feed'],
): number {
  return feed.filter((f) => f.kind === 'attendance').length;
}

/** The day's decision line: total waiting work across the three
 * streams the home already counts. Pure + exported for tests. */
export function workNowTotal(submissions: number, papers: number, attendanceAlerts: number): number {
  return Math.max(0, submissions) + Math.max(0, papers) + Math.max(0, attendanceAlerts);
}

function WorkNowStrip({
  submissions,
  papers,
  attendanceAlerts,
}: {
  submissions: number;
  papers: number;
  attendanceAlerts: number;
}) {
  const total = workNowTotal(submissions, papers, attendanceAlerts);
  if (total === 0) return null;
  const parts: string[] = [];
  if (submissions > 0) {
    parts.push(countAr(submissions, ['تسليم واحد بانتظار التصحيح', 'تسليمان بانتظار التصحيح', 'تسليمات بانتظار التصحيح', 'تسليماً بانتظار التصحيح']));
  }
  if (papers > 0) {
    parts.push(countAr(papers, ['بحث واحد بانتظار المراجعة', 'بحثان بانتظار المراجعة', 'بحوث بانتظار المراجعة', 'بحثاً بانتظار المراجعة']));
  }
  if (attendanceAlerts > 0) {
    parts.push(countAr(attendanceAlerts, ['تنبيه حضور واحد', 'تنبيها حضور', 'تنبيهات حضور', 'تنبيه حضور']));
  }
  return (
    <div className="td-worknow" role="status">
      <span className="td-worknow-lead">
        <Icon icon={ClipboardCheck} size={16} aria-hidden="true" />
        العمل الآن: {parts.join(' · ')}
      </span>
      {submissions > 0 && (
        <Link to="/teacher/assignments" className="btn primary sm hr-cta">
          ابدأ التصحيح
        </Link>
      )}
      {papers > 0 && (
        <Link to="/teacher/research" className="btn outline sm">
          راجِع البحوث
        </Link>
      )}
      {attendanceAlerts > 0 && (
        <Link to="/teacher/alerts" className="btn ghost sm">
          تنبيهات الحضور
        </Link>
      )}
    </div>
  );
}
