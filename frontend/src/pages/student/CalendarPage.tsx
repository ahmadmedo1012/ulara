import { useEffect, useMemo, useState, type FocusEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays, ChevronLeft, ChevronRight, ListTree, LayoutGrid, Columns3,
  Presentation, ClipboardList, ClipboardCheck, Radio,
  type LucideIcon,
} from 'lucide-react';
import { ErrorState, EmptyState, Skeleton } from '../../components/primitives/States';
import { PageFrame, PageHeader } from '../../components/patterns';
/* R359 (A3) — the sheet grammar: the framed month sheet (SheetSection)
 * + the KPI band of real payload counts replace the §B2 SectionBar /
 * BarCount register (the roster exemplar's recomposition). */
import { SheetSection, KpiBand, SheetEmpty } from '../../components/patterns';
import { EmptyCoursesPlate } from '../../components/illustrations/ink/empty-courses';
import { Icon } from '../../components/Icon';
import { useStudentDashboard, useMyEnrollments, useMyExams } from '../../hooks/useResources';
import { WEEKDAY_NAMES_AR, arUnit } from '../../lib/format';
import { ASSIGNMENT_KIND_LABEL, EXAM_KIND_LABEL } from '../../lib/courseMeta';
import { countAr } from '../../lib/format';
import {
  monthGrid,
  monthTitleAr,
  tripoliToday,
  tripoliDayKey,
  tripoliTime,
  civilKeyOf,
  civilDayParts,
  classEventsFromSchedule,
  datedEvents,
  examEvents,
  eventsByDay,
  eventsForDisplayedWeek,
  type CalendarCell,
  type CalendarEvent,
  type CalendarEventKind,
} from '../../lib/calendar';
import { formatDate } from '../../utils/numbers';
/* ── r305-c (schedule family) imports — the only region agent 2-c edits above the components ── */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-schedule.css';
/* R319 (c3-S2): the sheet system — the §B2 component anatomy + the
 * academic family's harmonics (the calendar's own grid/legend/detail
 * registers keep their r305-c pins; the week strip joins the sheet). */
import '../../styles/student/pages.css';
import '../../styles/student/academic-pages.css';

/**
 * r164-c — /student/calendar: the ONE calendar view (the Canvas
 * benchmark gap: "exams/deadlines invisible together"). A month grid,
 * RTL with Arabic month/day labels, every calendar-day concept anchored
 * to the AUDIENCE calendar (Africa/Tripoli — lib/calendar.ts mirrors
 * backend/src/lib/dates.ts), uniting the student's four deadline
 * surfaces in one place:
 *  · weekly schedule slots (recurring — /enrollments/me),
 *  · assignment due dates (the dashboard agenda's week window),
 *  · exam windows (openAt + closeAt — /exams/me, unbounded),
 *  · live sessions (the dashboard agenda's week window).
 * Composed CLIENT-SIDE from existing endpoints — no new backend route.
 * Every event row is a link to its source page (course / exam taker /
 * broadcast); today is highlighted; dots + legend carry the kinds.
 *
 * R359 (A3): the page speaks the sheet grammar — a KPI band of real
 * payload counts, then the month instrument inside ONE framed [01]
 * MONTH SHEET section (the month readout as the section title, the
 * navigation on the head rule's aside slot). The cal-* grid anatomy
 * is untouched.
 */

/* r405 W1 — the page's own sheet (the three views' new anatomy). */
import '../../styles/student/student-calendar.css';

/* r405 — the family's header CTA touch floor (pointer-independent). */
import '../../styles/student/student-touchfloor.css';
import { useTenantWords } from '../../hooks/useTenantWords';
/* r405 W1 — the three calendar views: month grid, week columns, agenda
 * list. One `mode` state; the tabs ride the shared `.tabs` tablist
 * grammar (roving tabindex + arrow keys, the TrainingPages twin). */
type CalMode = 'month' | 'week' | 'agenda';
const CAL_MODES: Array<{ key: CalMode; label: string; icon: LucideIcon }> = [
  { key: 'month', label: 'شهر', icon: LayoutGrid },
  { key: 'week', label: 'أسبوع', icon: Columns3 },
  { key: 'agenda', label: 'أجندة', icon: ListTree },
];

/* The week containing a civil day key — seven CalendarCell rows
 * (Sunday-first, the same contract monthGrid rides). Pure UTC math. */
function weekCellsOf(anchorKey: string): Array<{ key: string; dow: number; day: number; month: number; inMonth: boolean }> {
  const parts = civilDayParts(anchorKey);
  if (!parts) return [];
  const anchor = new Date(Date.UTC(parts.year, parts.month, parts.day, 12));
  const start = new Date(anchor);
  start.setUTCDate(anchor.getUTCDate() - anchor.getUTCDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return {
      key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`,
      dow: d.getUTCDay(),
      day: d.getUTCDate(),
      month: d.getUTCMonth(),
      inMonth: d.getUTCMonth() === parts.month,
    };
  });
}

/* «12 – 18 يناير» · «28 يناير – 3 فبراير» — the week's range title
 * (Latin digits, short months, the en-dash range form). */
function weekTitleAr(cells: ReturnType<typeof weekCellsOf>): string {
  if (cells.length < 7) return '';
  const fmt = (d: Date) => formatDate(d, { day: 'numeric', month: 'short' });
  const first = cells[0];
  const last = cells[6];
  if (!first || !last) return '';
  /* r443 — the year rides the cell's own civil month context: the
     grid only ever shows one calendar month at a time, and the cell
     carries month/year already; 2026 was a stale literal. */
  const toDate = (c: { day: number; month: number }) => new Date(Date.UTC(new Date().getUTCFullYear(), c.month, c.day, 12));
  return `${fmt(toDate(first))} – ${fmt(toDate(last))}`;
}

/* Shift a civil key ±n days (the week navigation's pure helper). */
function shiftDayKey(key: string, days: number): string {
  const parts = civilDayParts(key);
  if (!parts) return key;
  const d = new Date(Date.UTC(parts.year, parts.month, parts.day, 12));
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

const KIND_LEGEND: Array<{ kind: CalendarEventKind; label: string }> = [
  { kind: 'class', label: 'حصص ومحاضرات' },
  { kind: 'assignment', label: 'واجبات' },
  { kind: 'exam', label: 'اختبارات' },
  { kind: 'live', label: 'بث مباشر' },
];

const KIND_ICON: Record<CalendarEventKind, LucideIcon> = {
  class: Presentation,
  assignment: ClipboardList,
  exam: ClipboardCheck,
  live: Radio,
};

/** The exam window edge an exam event marks («يفتح» / «آخر تسليم»). */
function examPhaseLabel(phase: 'opens' | 'closes'): string {
  return phase === 'opens' ? 'يفتح' : 'آخر تسليم';
}

/* r425 FS5 — the legend is a FILTER: the month grid keeps its dots
 * (they name what each day holds), but the day detail + the counts
 * narrow to the chosen kind. 'all' is the honest default; the pure
 * helpers are unit-tested directly. */
export function visibleEventsByKind(
  events: readonly CalendarEvent[],
  kind: CalendarEventKind | 'all',
): CalendarEvent[] {
  return kind === 'all' ? [...events] : events.filter((ev) => ev.kind === kind);
}

const UPCOMING_HORIZON_DAYS = 30;

/** A wall-clock minute in Tripoli, independent of the date being browsed. */
export function nextUpcomingEvent(
  events: readonly CalendarEvent[],
  now: Date,
): CalendarEvent | null {
  const today = tripoliDayKey(now);
  const minute = tripoliTime(now);
  const horizon = shiftDayKey(today, UPCOMING_HORIZON_DAYS);
  return events
    .filter((ev) => ev.dayKey >= today && ev.dayKey <= horizon
      && (ev.dayKey !== today || ev.time === null || ev.time >= minute))
    .sort((a, b) => {
      const dayOrder = a.dayKey.localeCompare(b.dayKey);
      if (dayOrder !== 0) return dayOrder;
      if (a.time === null) return b.time === null ? 0 : 1;
      return b.time === null ? -1 : a.time.localeCompare(b.time);
    })[0] ?? null;
}

/** Expand recurring commitments across the actual next window, not the viewport month. */
function upcomingScheduleCells(today: string): CalendarCell[] {
  const parts = civilDayParts(today);
  if (!parts) return [];
  const start = Date.UTC(parts.year, parts.month, parts.day, 12);
  return Array.from({ length: UPCOMING_HORIZON_DAYS + 1 }, (_, i) => {
    const date = new Date(start + i * 86_400_000);
    const key = date.toISOString().slice(0, 10);
    return { key, dow: date.getUTCDay(), day: date.getUTCDate(), inMonth: true };
  });
}

function useUpcomingClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: number | undefined;
    const tick = () => {
      const instant = Date.now();
      setNow(instant);
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, 60_000 - instant % 60_000);
    };
    tick();
    window.addEventListener('focus', tick);
    return () => {
      window.removeEventListener('focus', tick);
      window.clearTimeout(timer);
    };
  }, []);
  return now;
}

/** «الأربعاء · 14 يناير» for a selected civil day key. */
function selectedDayLabel(key: string): string {
  const parts = civilDayParts(key);
  if (!parts) return key;
  const date = new Date(Date.UTC(parts.year, parts.month, parts.day, 12));
  const dow = WEEKDAY_NAMES_AR[date.getUTCDay()];
  const md = formatDate(date, { day: 'numeric', month: 'long' });
  return `${dow} · ${md}`;
}

/* Chromium can leave a focused date only partly visible in an overflow
 * rail. Reveal the complete date and its focus ring without scrolling the
 * page (or moving the rail on pointer focus). */
function revealFocusedCalendarDate(event: FocusEvent<HTMLDivElement>) {
  const rail = event.currentTarget;
  const date = event.target;
  if (!date.classList.contains('cal-cell') || !date.matches(':focus-visible') || rail.scrollWidth <= rail.clientWidth) return;
  const outer = rail.getBoundingClientRect();
  const inner = date.getBoundingClientRect();
  const style = getComputedStyle(date);
  const left = inner.left - parseFloat(style.scrollMarginLeft);
  const right = inner.right + parseFloat(style.scrollMarginRight);
  if (left < outer.left) rail.scrollLeft += left - outer.left;
  else if (right > outer.right) rail.scrollLeft += right - outer.right;
}

/* The weekday headings and their dates must scroll together in RTL when
 * the seven touch targets do not fit. Toolbar and day details stay put. */
function CalendarMonthColumns({ children, pending = false }: { children: ReactNode; pending?: boolean }) {
  return (
    <div className="cal-month-seat">
      {!pending && <p className="cal-month-scroll-hint">مرّر أفقياً لعرض بقية أيام الأسبوع</p>}
      <div className="cal-month-scroll" onFocus={pending ? undefined : revealFocusedCalendarDate}>
        <div className="cal-month-columns">
          <div className="cal-dow-row" aria-hidden>
            {WEEKDAY_NAMES_AR.map((name) => (
              <span key={name} className="cal-dow">{pending ? <Skeleton width={28} height={11} /> : name}</span>
            ))}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/* r299 (final C): match the settled month's footprint without mounting
 * the interactive .cal-grid or date buttons while data is loading. */
function CalendarSkeleton() {
  return (
    <CalendarMonthColumns pending>
      <div className="cal-grid-skel" aria-hidden>
        {Array.from({ length: 42 }).map((_, i) => (
          <span key={i} className="cal-cell-skel">
            <Skeleton width={24} height={24} rounded="var(--r-full, 999px)" />
          </span>
        ))}
      </div>
    </CalendarMonthColumns>
  );
}

export default function StudentCalendarPage() {
  const words = useTenantWords();
  const enrollments = useMyEnrollments();
  const dash = useStudentDashboard();
  const exams = useMyExams();

  // The view month + selected day live on the AUDIENCE calendar. The
  // initial view is today's Tripoli civil month; today's cell is the
  // initial selection. Lazy useState initializers read the clock once.
  // r304: todayKey is STATE (not a frozen const) so the «اليوم»
  // quick-return below can re-anchor the whole page to a freshly read
  // tripoliToday() when the session crosses midnight mid-browse — the
  // highlight, the view month and the selection can never disagree.
  const [todayKey, setTodayKey] = useState(() => civilKeyOf(tripoliToday()));
  const [view, setView] = useState(() => {
    const t = tripoliToday();
    return { year: t.year, month: t.month };
  });
  const [selectedKey, setSelectedKey] = useState(todayKey);
  /* r405 W1 — the view mode (month grid / week columns / agenda list)
   * and the week anchor (the displayed week's own day key; only the
   * week view reads it, and the «اليوم» quick-return re-anchors it). */
  const [mode, setMode] = useState<CalMode>('month');
  /* r425 FS5 — the legend filter (month view): null = كل الأنواع. */
  const [kindFilter, setKindFilter] = useState<CalendarEventKind | 'all'>('all');
  const [weekAnchor, setWeekAnchor] = useState(todayKey);
  const upcomingNow = useUpcomingClock();
  const upcomingToday = tripoliDayKey(new Date(upcomingNow));

  const cells = useMemo<CalendarCell[]>(() => monthGrid(view.year, view.month), [view]);
  /* r405 W1 — the displayed week's seven columns (the selected day's
   * week; today's before anything is selected). */
  const weekCells = useMemo(() => weekCellsOf(weekAnchor), [weekAnchor]);
  const weekTitle = useMemo(() => weekTitleAr(weekCells), [weekCells]);

  const scheduleSources = useMemo(() => (enrollments.data ?? []).map((e) => ({
    offeringId: e.offering.id,
    courseName: e.offering.course.name,
    slots: e.offering.schedule,
  })), [enrollments.data]);

  const datedCommitments = useMemo<CalendarEvent[]>(() => {
    if (!dash.data || !exams.data) return [];
    return [
      ...datedEvents(
        (dash.data?.agenda?.assignments ?? []).map((a) => ({
          id: a.id,
          title: `${ASSIGNMENT_KIND_LABEL[a.type]}: ${a.title}`,
          at: a.dueAt,
          to: `/student/courses/${a.offeringId}`,
        })),
        'assignment',
      ),
      ...examEvents(
        exams.data.map((e) => ({
          id: e.id,
          title: `${EXAM_KIND_LABEL[e.kind] ?? 'اختبار'}: ${e.title}`,
          openAt: e.openAt,
          closeAt: e.closeAt,
        })),
      ),
      ...datedEvents(
        dash.data.agenda.live.map((l) => ({
          id: l.id,
          title: `بث مباشر: ${l.title}`,
          at: l.scheduledAt,
          to: '/student/live',
        })),
        'live',
      ),
    ];
  }, [dash.data, exams.data]);

  // Month/week/agenda keep their existing browsable footprint and history.
  const events = useMemo(() => [
    ...classEventsFromSchedule(scheduleSources, cells), ...datedCommitments,
  ], [scheduleSources, cells, datedCommitments]);
  const upcomingCommitments = useMemo(() => [
    ...classEventsFromSchedule(scheduleSources, upcomingScheduleCells(upcomingToday)), ...datedCommitments,
  ], [scheduleSources, datedCommitments, upcomingToday]);

  const byDay = useMemo(() => eventsByDay(events), [events]);
  const week = useMemo(
    () => eventsForDisplayedWeek(scheduleSources, weekCells, datedCommitments),
    [scheduleSources, weekCells, datedCommitments],
  );
  const agendaDays = useMemo(() => {
    const horizon = shiftDayKey(todayKey, 30);
    return [...byDay.entries()]
      .filter(([k]) => k >= todayKey && k <= horizon)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, evs]) => ({ key, events: [...evs].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')) }));
  }, [byDay, todayKey]);
  const agendaEventTotal = useMemo(
    () => agendaDays.reduce((n, d) => n + d.events.length, 0),
    [agendaDays],
  );
  // Which kinds land on each cell (drives the dots, one per kind).
  const kindsByDay = useMemo(() => {
    const map = new Map<string, Set<CalendarEventKind>>();
    for (const ev of events) {
      const set = map.get(ev.dayKey) ?? new Set<CalendarEventKind>();
      set.add(ev.kind);
      map.set(ev.dayKey, set);
    }
    return map;
  }, [events]);
  const monthEventCount = useMemo(
    () => cells.filter((c) => c.inMonth && byDay.has(c.key)).length,
    [cells, byDay],
  );
  /* R359 — the KPI band's honest numerator: every event landing on an
   * in-month cell of the VIEW month (the same read the grid paints).
   * Out-of-month buckets never render, so they never count. */
  const monthEventTotal = useMemo(
    () => cells.filter((c) => c.inMonth).reduce((n, c) => n + (byDay.get(c.key)?.length ?? 0), 0),
    [cells, byDay],
  );

  const shiftMonth = (delta: number) => {
    setView((v) => {
      const d = new Date(Date.UTC(v.year, v.month + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });
  };

  /* r304 — «اليوم» quick-return: month browsing (and day selection)
   * loses the «where am I» anchor, so the header offers one honest tap
   * back. The chip renders ONLY while the page is away from today —
   * the visible month ≠ today's Tripoli civil month OR the selected
   * day ≠ today. The handler re-reads tripoliToday() (the same
   * lib/calendar.ts helper that built the initial state — no
   * reinvented date math) and re-anchors view + selection + highlight
   * together. Hidden when already on today: no dead control. */
  const todayParts = civilDayParts(todayKey);
  const awayFromToday = todayParts !== null &&
    (view.year !== todayParts.year || view.month !== todayParts.month || selectedKey !== todayKey);
  const awayFromThisWeek = weekAnchor !== todayKey;
  const goToday = () => {
    const t = tripoliToday();
    const key = civilKeyOf(t);
    setTodayKey(key);
    setView({ year: t.year, month: t.month });
    setSelectedKey(key);
    setWeekAnchor(key);
  };

  /* r405 W1 — the mode tablist's keyboard contract (RTL arrows, roving
   * tabindex — the TrainingPages twin). */
  const onModeTabsKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const idx = CAL_MODES.findIndex((m) => m.key === mode);
    let next: number | null = null;
    if (e.key === 'ArrowLeft') next = (idx + 1) % CAL_MODES.length;
    else if (e.key === 'ArrowRight') next = (idx - 1 + CAL_MODES.length) % CAL_MODES.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = CAL_MODES.length - 1;
    if (next === null) return;
    const entry = CAL_MODES[next];
    if (!entry) return;
    e.preventDefault();
    setMode(entry.key);
    document.getElementById(`cal-mode-${entry.key}`)?.focus();
  };

  /* The month navigation cluster — R359: it rides the framed sheet's
   * head-rule aside slot (never floating buttons). «السابق» points
   * inline-START (right in RTL = the past), «التالي» inline-END (left
   * = forward); the «اليوم» chip appears ONLY while the page sits
   * away from today. */
  const monthNav = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn ghost sm cal-nav-btn"
        onClick={() => shiftMonth(-1)}
        aria-label="الشهر السابق"
      >
        <Icon icon={ChevronRight} size={16} aria-hidden />
      </button>
      {awayFromToday && (
        <button
          type="button"
          className="btn ghost sm cal-nav-btn"
          onClick={goToday}
          aria-label="العودة إلى اليوم"
        >
          اليوم
        </button>
      )}
      <button
        type="button"
        className="btn ghost sm cal-nav-btn"
        onClick={() => shiftMonth(1)}
        aria-label="الشهر التالي"
      >
        <Icon icon={ChevronLeft} size={16} aria-hidden />
      </button>
    </div>
  );

  // ── Loading / error shells (the shared States grammar) ──────────
  if (enrollments.isPending || dash.isPending || exams.isPending) {
    return (
      <div className="r319s-page student-calendar-page">
      <PageFrame width="default">
        <PageHeader icon={CalendarDays} eyebrow={words.students} title="التقويم الأكاديمي" description="جارٍ جمع مواعيدك…" />
        {/* R359 — the pending mirror holds the SAME framed month sheet
            (the month title is view state, not payload — it reads
            honestly while the sources load); the body is the footprint
            skeleton, never the interactive grid (the r172b law). */}
        <SheetSection
          size="lg"
          title={<span aria-live="polite">{monthTitleAr(view.year, view.month)}</span>}
          pad="none"
        >
          <div aria-busy="true" aria-live="polite">
            <CalendarSkeleton />
          </div>
        </SheetSection>
      </PageFrame>
      </div>
    );
  }
  if (enrollments.isError || dash.isError || exams.isError) {
    const failed = enrollments.isError ? enrollments : dash.isError ? dash : exams;
    return (
      <div className="r319s-page student-calendar-page">
      <PageFrame width="default">
        <PageHeader icon={CalendarDays} eyebrow={words.students} title="التقويم الأكاديمي" />
        <SheetSection title="مواعيد الشهر">
          <ErrorState
            message="تعذَّر تحميل التقويم الأكاديمي"
            error={failed.error}
            onRetry={() => {
              enrollments.refetch();
              dash.refetch();
              exams.refetch();
            }}
          />
        </SheetSection>
      </PageFrame>
      </div>
    );
  }

  const selectedEvents = selectedKey ? byDay.get(selectedKey) ?? [] : [];
  // The kinds landing on the selected day (drives the detail head's
  // kind dots — the same legend dots the grid cells carry).
  const selectedKindSet = new Set(selectedEvents.map((ev) => ev.kind));
  /* r425 FS5 — the day detail narrows to the legend's chosen kind
   * (dots stay unfiltered: they name the day's contents honestly). */
  const filteredSelectedEvents = visibleEventsByKind(selectedEvents, kindFilter);
  const nextEvent = nextUpcomingEvent(upcomingCommitments, new Date(upcomingNow));

  /* r405 W1 — the mode switcher row: the tablist (three views) + the
   * view controls docked directly onto the calendar sheet. */
  const modeTabs = (
    <div className="cal-mode-row">
      <div className="tabs cal-mode-tabs" role="tablist" aria-label="أوضاع التقويم" onKeyDown={onModeTabsKeyDown}>
        {CAL_MODES.map((m) => (
          <button
            key={m.key}
            id={`cal-mode-${m.key}`}
            type="button"
            role="tab"
            aria-selected={mode === m.key}
            aria-controls="cal-mode-panel"
            tabIndex={mode === m.key ? 0 : -1}
            className={`tab${mode === m.key ? ' on' : ''}`}
            onClick={() => setMode(m.key)}
          >
            <Icon icon={m.icon} size={16} aria-hidden /> {m.label}
          </button>
        ))}
      </div>
    </div>
  );

  /* r405 W1 — the week view's navigation (the month cluster's twin:
   * prev/next shift the week anchor ±7 days; «هذا الأسبوع» appears only
   * while away from today's week). */
  const weekNav = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn ghost sm cal-nav-btn"
        onClick={() => setWeekAnchor((k) => shiftDayKey(k, -7))}
        aria-label="الأسبوع السابق"
      >
        <Icon icon={ChevronRight} size={16} aria-hidden />
      </button>
      {awayFromThisWeek && (
        <button type="button" className="btn ghost sm cal-nav-btn" onClick={goToday}>
          هذا الأسبوع
        </button>
      )}
      <button
        type="button"
        className="btn ghost sm cal-nav-btn"
        onClick={() => setWeekAnchor((k) => shiftDayKey(k, 7))}
        aria-label="الأسبوع التالي"
      >
        <Icon icon={ChevronLeft} size={16} aria-hidden />
      </button>
    </div>
  );

  return (
    <div className="r319s-page student-calendar-page">
    <PageFrame width="default">
      <PageHeader icon={CalendarDays}
        eyebrow={words.students}
        title="التقويم الأكاديمي"
        keepDescription description="حصصك الأسبوعية ومواعيد الواجبات ونوافذ الاختبارات والبث المباشر، بتوقيت ليبيا."
        /* r341 D7a — the header's action seat: the honest cross-route
           verb on the accent register (the quality pages' «لوحة الجودة»
           precedent). The calendar is a read-only composition — its one
           primary action sends the student to TODAY's commitments on
           the dashboard (the reciprocal of the dashboard's «التقويم
           الكامل» ghost). */
        actions={
          <Link to="/student/dashboard" className="btn accent sm">
            التزامات اليوم
          </Link>
        }
      />

      {/* r425 FS5 — «التالي»: the nearest upcoming commitment as one
          calm link row (Google Calendar's next-event read). Honest
          absence when the independent current window holds nothing. Tapping lands on the
          event's own page (ev.to), never a dead chip. */}
      {nextEvent && (
        <Link to={nextEvent.to} className="cal-next-strip" aria-label={`الحدث التالي: ${nextEvent.title}`}>
          <span className="cal-next-eyebrow">التالي</span>
          <span className="cal-next-when">
            {nextEvent.dayKey === upcomingToday ? 'اليوم' : selectedDayLabel(nextEvent.dayKey)}
            {nextEvent.time ? <> · <bdi>{nextEvent.time}</bdi></> : null}
          </span>
          <span className="cal-next-title">{nextEvent.title}</span>
          <span className="cal-next-kind">
            <i className="cal-dot" data-kind={nextEvent.kind} aria-hidden />
          </span>
          <Icon icon={ChevronLeft} size={16} className="cal-event-chevron" aria-hidden />
        </Link>
      )}

      {/* r405 W1 — the mode switcher: شهر / أسبوع / أجندة (the shared
          tablist grammar; the sheet below answers the aria-controls).
          The retired WeekStrip lived here — the new WEEK view carries
          the same datum with its events, so the strip was a third time
          surface on one page (the r351 lesson applied one screen late). */}
      {modeTabs}

      {/* R359 — the framed calendar sheet: the title + aside follow the
          active mode (month readout + month nav · week range + week nav ·
          agenda title, no nav). The legend / weekday row / 42-cell grid /
          day detail keep their cal-* anatomy inside the frame — pad=none
          because the grid IS the body. */}
      <SheetSection
        size="lg"
        title={
          <span aria-live="polite">
            {mode === 'month'
              ? monthTitleAr(view.year, view.month)
              : mode === 'week'
                ? weekTitle
                : 'الأجندة القادمة'}
          </span>
        }
        aside={mode === 'month' ? monthNav : mode === 'week' ? weekNav : undefined}
        pad="none"
      >
        {mode === 'week' ? (
          /* r405 W1 — WEEK VIEW: the seven days of the anchored week as
             columns (a stacked day list below 760px), every event a link
             row in the cal-event grammar. Today inks; quiet days say so. */
          <div className="cal-week" id="cal-mode-panel" role="tabpanel" aria-label={`أسبوع ${weekTitle}`}>
            {weekCells.map((c) => {
              const evs = week.byDay.get(c.key) ?? [];
              const isToday = c.key === todayKey;
              const isWeekend = c.dow === 5 || c.dow === 6;
              return (
                <section key={c.key} className="cal-wday" data-today={isToday || undefined} data-weekend={isWeekend || undefined}
                  data-empty-day={evs.length === 0 || undefined}>
                  <h4 className="cal-wday-head">
                    <span className="cal-wday-name">{isToday ? 'اليوم' : WEEKDAY_NAMES_AR[c.dow]}</span>
                    <bdi className="cal-wday-num">{c.day}</bdi>
                  </h4>
                  {evs.length === 0 ? (
                    <p className="cal-wday-empty">لا مواعيد</p>
                  ) : (
                    <div className="cal-wday-events">
                      {evs.map((ev) => (
                        <Link key={ev.id} to={ev.to} className="cal-wchip" data-kind={ev.kind}>
                          <i className="cal-dot" data-kind={ev.kind} aria-hidden />
                          <span className="cal-wchip-time">{ev.time ? <bdi>{ev.time}</bdi> : '—'}</span>
                          <span className="cal-wchip-title">{ev.title}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ) : mode === 'agenda' ? (
          /* r405 W1 — AGENDA VIEW: today forward, 30 days, one grouped
             list in the cal-event-row grammar (times in mono, kind icons,
             every row a link). Day groups stay flat — no nesting. */
          <div className="cal-agenda" id="cal-mode-panel" role="tabpanel" aria-label="مواعيد الأيام الثلاثين القادمة">
            {agendaDays.length === 0 ? (
              <SheetEmpty
                code="NO-EVENTS"
                title="لا مواعيد قادمة"
                desc="لا مواعيد خلال 30 يوماً قادمة. عد إلى وضع الشهر لاستعراض مواعيد أبعد من ذلك."
                art={<EmptyCoursesPlate />}
              />
            ) : agendaDays.map(({ key, events }) => (
              <section key={key} className="cal-agenda-day" data-today={key === todayKey || undefined}>
                <h4 className="cal-agenda-head">
                  <span className="cal-agenda-date">{key === todayKey ? `اليوم · ${selectedDayLabel(key)}` : selectedDayLabel(key)}</span>
                  <span className="sg-flag" data-tone="signal">{arUnit(events.length, 'حدث واحد', 'حدثان', 'أحداث')}</span>
                </h4>
                <div className="cal-detail-list">
                  {events.map((ev) => (
                    <Link key={ev.id} to={ev.to} className="cal-event-row">
                      <span className="cal-event-icon" data-kind={ev.kind}>
                        <Icon icon={KIND_ICON[ev.kind]} size={18} aria-hidden />
                      </span>
                      <span className="cal-event-time">
                        {ev.time ? <bdi>{ev.time}</bdi> : '—'}
                      </span>
                      <span className="cal-event-title">
                        {ev.title}
                        {ev.phase && (
                          <span className="cal-event-phase">{examPhaseLabel(ev.phase)}</span>
                        )}
                      </span>
                      <Icon icon={ChevronLeft} size={16} className="cal-event-chevron" aria-hidden />
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* The month view carries the SAME tabpanel seat as week/agenda
             so every mode tab's aria-controls resolves to a mounted panel
             (axe aria-valid-attr-value on #cal-mode-month). */
          <div id="cal-mode-panel" role="tabpanel" aria-label={monthTitleAr(view.year, view.month)}>
          <>
        {/* the reference micro-label: the legend is a metadata block — classify
            it (the chips below carry the kinds; tone on the dot only). */}
        <div className="cal-legend" aria-label="مفتاح الرموز">
          <span className="r305s-eyebrow">أنواع المواعيد</span>
          {KIND_LEGEND.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              className={`cal-legend-item cal-legend-btn${kindFilter === kind ? ' on' : ''}`}
              aria-pressed={kindFilter === kind}
              aria-label={`تصفية: ${label}`}
              onClick={() => setKindFilter((cur) => (cur === kind ? 'all' : kind))}
            >
              <i className="cal-dot" data-kind={kind} aria-hidden />
              {label}
            </button>
          ))}
          {kindFilter !== 'all' && (
            <button
              type="button"
              className="cal-legend-item cal-legend-btn cal-legend-clear"
              onClick={() => setKindFilter('all')}
            >
              كل الأنواع
            </button>
          )}
        </div>

        <CalendarMonthColumns>
        {/* The 42-cell month grid. Cells are buttons (select a day);
            the day's events render in the detail list below and are
            the actual navigation affordances.
            r169a: role="group", not "grid" — a data grid requires
            row/gridcell structure and keyboard two-axis navigation;
            this is a plain interactive group of day buttons (axe
            aria-required-children fired on the direct button
            children). Group keeps the label without the structural
            promise. */}
        <div className="cal-grid" role="group" aria-label={`تقويم ${monthTitleAr(view.year, view.month)}`}>
          {cells.map((cell) => {
            const kinds = kindsByDay.get(cell.key);
            const kindCount = kinds?.size ?? 0;
            const eventCount = byDay.get(cell.key)?.length ?? 0;
            const isToday = cell.key === todayKey;
            const dayName = isToday ? `اليوم ${WEEKDAY_NAMES_AR[cell.dow]}` : WEEKDAY_NAMES_AR[cell.dow];
            /* r305-c the reference chrome: the weekend (Libya: Friday + Saturday
             * on the 0=Sunday contract) takes a quiet ink step — presentational
             * only, the cell's data/aria contract is untouched. */
            const isWeekend = cell.dow === 5 || cell.dow === 6;
            return (
              <button
                key={cell.key}
                type="button"
                className="cal-cell"
                data-in-month={cell.inMonth}
                data-weekend={isWeekend || undefined}
                data-today={isToday || undefined}
                data-selected={selectedKey === cell.key || undefined}
                aria-pressed={selectedKey === cell.key}
                aria-label={`${dayName} ${cell.day}${eventCount > 0 ? ` · ${arUnit(eventCount, 'حدث واحد', 'حدثان', 'أحداث')}` : ''}`}
                onClick={() => setSelectedKey(cell.key)}
              >
                <span className="cal-day-num">{cell.day}</span>
                {kindCount > 0 && (
                  <span className="cal-dots">
                    {KIND_LEGEND.map(({ kind }) =>
                      kinds?.has(kind) ? <i key={kind} className="cal-dot" data-kind={kind} /> : null,
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        </CalendarMonthColumns>

        {/* The selected day's events — every row is a link to the
            event's source page (course / exam taker / broadcast). */}
        <div className="cal-detail">
          {monthEventCount === 0 ? (
            /* R359: the quiet month is the sheet's reserved-but-empty
               region — the hairline placeholder frame (the old
               EmptyCell's copy, kept honest and verbatim). */
            <SheetEmpty
              code="NO-EVENTS"
              title="شهر هادئ"
              desc={words.provider ? `لا مواعيد في ${monthTitleAr(view.year, view.month)}. جرّب شهرًا آخر، أو راجع جدولك ودوراتك.` : `لا مواعيد في ${monthTitleAr(view.year, view.month)}. جرّب شهرًا آخر، أو راجع جدولك ومقرّراتك.`}
              art={<EmptyCoursesPlate />}
            />
          ) : selectedEvents.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={selectedKey ? selectedDayLabel(selectedKey) : 'اختر يومًا'}
              description="لا أحداث في هذا اليوم. اختر يومًا آخر من الشبكة أعلاه."
            />
          ) : (
            <>
              <header className="cal-detail-head">
                <span className="cal-detail-date">
                  {selectedKey ? selectedDayLabel(selectedKey) : ''}
                </span>
                {/* r304 — the day's kind mix as legend dots beside the
                    count (multi-kind days only): the rows carry the
                    words, the dots anchor the eye — the same division
                    of labour the legend and grid cells already use. */}
                <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                  {selectedKindSet.size > 1 && (
                    <span aria-hidden style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-1-5)' }}>
                      {KIND_LEGEND.filter(({ kind }) => selectedKindSet.has(kind)).map(({ kind }) => (
                        <i key={kind} className="cal-dot" data-kind={kind} />
                      ))}
                    </span>
                  )}
                  {/* R359: the day's event count rides the flat hairline
                      flag (the ONE signal tone) — never a tinted pill. */}
                  <span className="sg-flag" data-tone="signal">{kindFilter === 'all'
                    ? arUnit(selectedEvents.length, 'حدث واحد', 'حدثان', 'أحداث')
                    : `${arUnit(filteredSelectedEvents.length, 'حدث واحد', 'حدثان', 'أحداث')} من نوع «${KIND_LEGEND.find((k) => k.kind === kindFilter)?.label ?? ''}»`}</span>
                </span>
              </header>
              {kindFilter === 'all' && selectedKindSet.size > 1 && (
                <p className="cal-day-kindmix">
                  {KIND_LEGEND.filter(({ kind }) => selectedKindSet.has(kind)).map(({ kind, label }) => {
                    const n = selectedEvents.filter((ev) => ev.kind === kind).length;
                    return (
                      <span key={kind}>
                        <i className="cal-dot" data-kind={kind} aria-hidden /> {label} {arUnit(n, 'حدث واحد', 'حدثان', 'أحداث')}
                      </span>
                    );
                  })}
                </p>
              )}
              {filteredSelectedEvents.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="لا أحداث من هذا النوع في هذا اليوم"
                  description="غيّر نوع التصفية أعلاه أو اختر يومًا آخر."
                  action={(
                    <button type="button" className="btn ghost sm" onClick={() => setKindFilter('all')}>
                      كل الأنواع
                    </button>
                  )}
                />
              ) : (
              <div className="cal-detail-list">
                {filteredSelectedEvents.map((ev) => (
                  <Link key={ev.id} to={ev.to} className="cal-event-row">
                    <span className="cal-event-icon" data-kind={ev.kind}>
                      <Icon icon={KIND_ICON[ev.kind]} size={18} aria-hidden />
                    </span>
                    <span className="cal-event-time">
                      {ev.time ? <bdi>{ev.time}</bdi> : '—'}
                    </span>
                    <span className="cal-event-title">
                      {ev.title}
                      {ev.phase && (
                        <span className="cal-event-phase">{examPhaseLabel(ev.phase)}</span>
                      )}
                    </span>
                    <Icon icon={ChevronLeft} size={16} className="cal-event-chevron" aria-hidden />
                  </Link>
                ))}
              </div>
              )}
            </>
          )}
        </div>
          </>
          </div>
        )}
      </SheetSection>

      {/* The figures describe the calendar above. Keep them out of the
          way of the next commitment and the calendar controls. */}
      <KpiBand
        label="ملخّص التقويم"
        items={[
          {
            label: words.provider ? 'دورات مسجّلة هذه الدفعة' : 'مقرّرات مسجّلة هذا الفصل',
            value: enrollments.data?.length ?? 0,
          },
          {
            label: mode === 'month'
              ? 'مواعيد في الشهر المعروض'
              : mode === 'week'
                ? 'مواعيد في الأسبوع المعروض'
                : 'مواعيد في الأجندة',
            value: mode === 'month' ? monthEventTotal : mode === 'week' ? week.total : agendaEventTotal,
            delta: mode === 'month' && monthEventCount > 0
              ? countAr(monthEventCount, ['يوم واحد له مواعيد', 'يومان لهما مواعيد', 'أيام لها مواعيد', 'يوماً له مواعيد'])
              : undefined,
          },
          {
            label: 'نوافذ اختبارات مفتوحة',
            value: exams.data?.length ?? 0,
          },
          {
            label: 'واجبات في أجندة الأسبوع',
            value: dash.data?.agenda?.assignments.length ?? 0,
          },
        ]}
      />
    </PageFrame>
    </div>
  );
}
