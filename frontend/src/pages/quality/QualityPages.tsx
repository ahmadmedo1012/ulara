import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, BarElement, ArcElement, Filler, Tooltip, Legend, type ChartOptions,
} from 'chart.js';
import {
  BookOpen, Activity,
  FileText, ClipboardCheck, ListChecks,
  School, Star, ArrowLeft, X, BadgeCheck,
  CheckCircle2, Search, Eye,
  type LucideIcon, BookCheck, Bell
} from 'lucide-react';
import { useAuthStore, useInstitutionScope } from '../../stores/auth.store';
import { withInstitutionScope } from '../../lib/queryClient';
import { Card, Badge, AlertRow, ProgressBar, UserAvatar } from '../../components/primitives';
/* R341 t06 (INV-2 D3): the sector's nine hand-rolled .page-header seats
 * fold onto the ONE shared patterns PageHeader — the platform's newest
 * header grammar (the primitives/PageHeader form stays for the families
 * that still own it). */
import { PageHeader } from '../../components/patterns';
/* R359 (A3) — the sheet grammar: the quality dashboard is the
 * reference implementation of the authenticated product's new page
 * language (framed sections + the KPI band + the lateral split). */
import { SheetSection, KpiBand } from '../../components/patterns';
import { ChartFrame } from '../../components/charts';
import { cartesianOptions, radialOptions, chartColors, chartPalette, useChartThemeKey } from '../../lib/chartTheme';
import { ErrorState, EmptyState, ChartSkeleton, ListSkeleton, TableSkeleton, Skeleton } from '../../components/primitives/States';
import { useCompactRosterBand } from '../admin/AdminPages'; // R341 deadcode reconciliation — one definition (see the Professor Evaluation note)
import { Icon } from '../../components/Icon';
import { api, unwrap } from '../../lib/api';
import { formatRelativeArShort, countAr } from '../../lib/format';
import '../../styles/training.css'; // .filter-pill family (D11 css split, 12-15)
import '../../styles/quality/rosters.css';
import { bidiProse, formatDate, formatNum, formatPctValue } from '../../utils/numbers';
// R304: the teacher & quality family sheet (tq-/tpg-/qlt-/exa-/oex-/cur-)
// — the quality sector's qlt-* rules consolidated there, and the roster
// toolbar migrated OFF the borrowed .admin-students-* chrome onto the
// family-owned .tq-toolbar/.tq-search pill.
// R305 DS (§0+§D): the shared hr- primitives + this family's
// quality-boards overlay. Imported AFTER the R304 family sheet so the
// equal-specificity the reference rules land last.
import '../../styles/teacher/ds-core.css';
import '../../styles/quality/dashboard.css';
import '../../styles/quality/curriculum.css';
import { wordFor } from '../../lib/nav';
import { useTenantWords } from '../../hooks/useTenantWords';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Filler, Tooltip, Legend);

/* ════════════════════════════════════════════════════════════════
   API hooks
   ════════════════════════════════════════════════════════════════ */
interface QualityOverview {
  users: Partial<Record<'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY', number>>;
  courses: number;
  offerings: number;
  lectures: number;
  attendance: Partial<Record<'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED', number>>;
  papers: Partial<Record<'UPLOADED' | 'SCANNING' | 'CHECKS_PASSED' | 'CHECKS_FAILED' | 'GRADED' | 'PUBLISHED', number>>;
}

const useOverview = () => {
  const inst = useInstitutionScope(); // r180: scoped key
  return useQuery({
    /* r180: /quality/* is institution-scoped server-side — scoped key. */
    queryKey: withInstitutionScope(['quality', 'overview'], inst),
    queryFn: () => unwrap<QualityOverview>(api.get('/quality/overview')),
  });
};

interface QualityCourse {
  id: string;
  term: string;
  course: { id: string; name: string; code: string; themeColor?: string | null };
  teacher: { id: string; firstName: string; lastName: string };
  _count: { enrollments: number; lectures: number; materials: number; assignments: number };
  /** Present only on ?metric= drill-downs (5-B1): null = no countable
   *  data for this offering — render «لا بيانات», never a fake 0/100. */
  metrics?: { attendanceRate?: number | null; completionRate?: number | null };
}

/**
 * r183-B5 (A8 wave-A P2-2 recurrence — the silent-capped roster): the
 * envelope now carries `meta.total` (counted BEFORE take:50 server-side),
 * and `q` runs the search server-side (course name/code). Optional so
 * an older payload without meta still renders — the count line falls
 * back to the visible rows (the r165g alerts-page degrade contract).
 */
interface QualityRosterEnvelope<T> {
  data: T[];
  meta?: { total: number };
}

const useQualityCourses = (metric?: 'attendance' | 'completion', q?: string) => {
  const inst = useInstitutionScope(); // r180: scoped key
  return useQuery({
    /* r180: /quality/* is institution-scoped server-side — scoped key.
     * r183-B5: q rides the key (the debounced search term). */
    queryKey: withInstitutionScope(['quality', 'courses', metric ?? 'all', q ?? ''], inst),
    queryFn: async () => {
      const res = await api.get<QualityRosterEnvelope<QualityCourse>>('/quality/courses', {
        params: {
          ...(metric ? { metric } : {}),
          ...(q ? { q } : {}),
        },
      });
      return res.data;
    },
  });
};

interface ProfessorRow {
  id: string;
  firstName: string;
  lastName: string;
  avatarInitials?: string | null;
  avatarColor?: string | null;
  rank: string;
  specialty: string;
  faculty: string;
  department: string;
  offerings: number;
  totals: { enrollments: number; materials: number; lectures: number; assignments: number; attendance: number };
  satisfaction: number;
  // r151a (R5-A5): honesty flags the backend already sends — satisfaction
  // and response time are deterministic placeholders, not survey
  // measurements (learning.routes.ts marks both *Estimated: true). The
  // engagement page already honors its analogous weeklyActiveEstimated;
  // these columns deserve the same treatment instead of posing as measured.
  satisfactionEstimated?: boolean;
  responseHours: number;
  responseHoursEstimated?: boolean;
  compliance: number;
}
const useProfessors = (q?: string) => {
  const inst = useInstitutionScope(); // r180: scoped key
  return useQuery({
    /* r180: /quality/* is institution-scoped server-side — scoped key.
     * r183-B5: q rides the key (the debounced search term); the
     * envelope carries meta.total (count before take:100). */
    queryKey: withInstitutionScope(['quality', 'professors', q ?? ''], inst),
    queryFn: async () => {
      const res = await api.get<QualityRosterEnvelope<ProfessorRow>>('/quality/professors', {
        params: q ? { q } : undefined,
      });
      return res.data;
    },
  });
};

interface Engagement {
  attendance: { presentRate: number; lateRate: number; absentRate: number; total: number };
  videos: { totalLectures: number; totalEvents: number; completionRate: number; completedLectures: number; watchTimeMeasured?: boolean };
  enrollments: number;
  totalStudents: number;
  papersByStatus: Record<string, number>;
  weeklyActive: number[];
  /** True when any value was simulated or scaled from thin samples. */
  weeklyActiveEstimated: boolean;
}
function qualityWatchTime(videos: Engagement['videos'] | undefined): number | null {
  if (!videos || !Number.isInteger(videos.totalEvents) || videos.totalEvents <= 0) return null;
  const { completionRate, watchTimeMeasured } = videos;
  if (!Number.isFinite(completionRate) || completionRate < 0) return null;
  // Legacy zero did not distinguish missing duration from a measured zero.
  return (watchTimeMeasured ?? (completionRate > 0)) ? completionRate : null;
}

const useEngagement = () => {
  const inst = useInstitutionScope(); // r180: scoped key
  return useQuery({
    /* r180: /quality/* is institution-scoped server-side — scoped key. */
    queryKey: withInstitutionScope(['quality', 'engagement'], inst),
    queryFn: () => unwrap<Engagement>(api.get('/quality/engagement')),
  });
};

interface FacultyTree {
  id: string;
  name: string;
  iconEmoji?: string | null;
  departments: Array<{
    id: string;
    name: string;
    _count?: { courses: number };
    courses: Array<{
      id: string;
      name: string;
      code: string;
      themeColor?: string | null;
      offerings: Array<{
        id: string;
        term: string;
        _count: { lectures: number; materials: number; assignments: number; enrollments: number };
      }>;
      _count: { offerings: number; concepts: number };
    }>;
  }>;
}
const useCurriculum = () => {
  const inst = useInstitutionScope(); // r180: scoped key
  return useQuery({
    /* r180: /quality/* is institution-scoped server-side — scoped key. */
    queryKey: withInstitutionScope(['quality', 'curriculum'], inst),
    queryFn: () => unwrap<FacultyTree[]>(api.get('/quality/curriculum')),
  });
};

const RANK_LABEL: Record<string, string> = {
  LECTURER: 'محاضر',
  ASSISTANT_PROFESSOR: 'أستاذ مساعد',
  ASSOCIATE_PROFESSOR: 'أستاذ مشارك',
  PROFESSOR: 'أستاذ',
};

/* ════════════════════════════════════════════════════════════════
   Quality alerts — derived from real database signals
   (shared by the dashboard's summary card + the full alerts page)
   ════════════════════════════════════════════════════════════════ */

interface QualityAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'attendance' | 'plagiarism' | 'content';
  title: string;
  description: string;
  occurredAt: string;
}
const QUALITY_ALERT_CODE = /((?<![\p{L}\p{N}_-])[A-Z]{2,6}-[0-9]{2,4}(?![\p{L}\p{N}_-]))/u;

// Keep short code-shaped tokens together without changing the API title,
// assigning meaning to the token, or changing how the Arabic prose wraps.
function qualityAlertPreviewTitle(title: string) {
  return title.split(QUALITY_ALERT_CODE).map((part, index) =>
    index % 2 === 0 ? part : <bdi key={index} dir="ltr" style={{ whiteSpace: 'nowrap' }}>{part}</bdi>,
  );
}

interface QualityAlertsResponse {
  alerts: QualityAlert[];
  counts: { critical: number; warning: number; info: number; total: number };
}

interface QualityAlertsPageEnvelope {
  data: QualityAlertsResponse;
  meta?: { nextCursor: string | null };
}

const QUALITY_ALERT_PAGE_SIZE = 20;

const SEVERITY_TONE: Record<QualityAlert['severity'], 'red' | 'amber' | 'brand'> = {
  critical: 'red',
  warning: 'amber',
  info: 'brand',
};
/* R305 DS (§D): the alert row chip rides §0's vocabulary — the same
 * severity semantics the R304 edge paints, in the one chip lexicon. */
const SEVERITY_CHIP_TONE: Record<QualityAlert['severity'], 'danger' | 'warn' | 'info'> = {
  critical: 'danger',
  warning: 'warn',
  info: 'info',
};
/* 4C-b: the alerts page's row chip label — the severity word rides the
 * semantic badge so a row is readable at a glance (dashboard summary
 * keeps the bare AlertRow grammar). */
const SEVERITY_LABEL: Record<QualityAlert['severity'], string> = {
  critical: 'حرج',
  warning: 'تحذير',
  info: 'معلومة',
};
/* 4C-b: the oversight-sector read-only cue — rides every quality page
 * header (muted neutral badge + Eye icon; the sector has no authoring
 * affordances at all). r299 (E item 1): the dashboard joined its
 * siblings — its former gold ShieldCheck «وصول قراءة فقط» badge
 * retired (gold is achievements-only per the token discipline).
 * R341 t06: the sector brow «قطاع ضمان الجودة» now rides the shared
 * PageHeader's eyebrow slot on every seat (the local QualityBrow span
 * retired with the raw headers) — under .hr-scope the .pf-eyebrow line
 * is re-voiced as the reference brow (ds-core.css §A1). */
function ReadOnlyBadge() {
  return (
    <Badge icon={Eye}>قراءة فقط</Badge>
  );
}

/** R305 DS (§D): the status vocabulary rides §0's .hr-chip tones —
 *  the R304 ThemeColor bands (r299 E6) translated to the chip lexicon.
 *  Same bands, one vocabulary: content scores 80/50 (courses), the
 *  professor compliance band 75/50. Zero/no-data stays neutral (the
 *  honest «لا محتوى بعد» register — never a colored fake). */
function completionChipTone(score: number): 'ok' | 'warn' | 'danger' {
  return score >= 80 ? 'ok' : score >= 50 ? 'warn' : 'danger';
}
function complianceChipTone(pct: number): 'ok' | 'warn' | 'danger' {
  return pct >= 75 ? 'ok' : pct >= 50 ? 'warn' : 'danger';
}

const CATEGORY_ICON: Record<QualityAlert['category'], LucideIcon> = {
  attendance: ClipboardCheck,
  plagiarism: FileText,
  content: BookOpen,
};

/* formatRelativeArShort (compact relative time) lives in lib/format.ts
 * (wave 9-a) — identical strings to the former local copy. */

const useQualityAlerts = () => {
  const inst = useInstitutionScope(); // r180: scoped key
  return useQuery({
    /* r180: /quality/* is institution-scoped server-side — scoped key. */
    queryKey: withInstitutionScope(['quality', 'alerts'], inst),
    queryFn: () => unwrap<QualityAlertsResponse>(api.get('/quality/alerts')),
    staleTime: 60_000,
  });
};

function useQualityAlertsPages() {
  const inst = useInstitutionScope();
  return useInfiniteQuery({
    // Keep the dashboard's unpaginated preview on its own cache entry.
    queryKey: withInstitutionScope(['quality', 'alerts', 'pages'], inst),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => (await api.get<QualityAlertsPageEnvelope>('/quality/alerts', {
      params: pageParam === null ? undefined : { cursor: pageParam, limit: QUALITY_ALERT_PAGE_SIZE },
    })).data,
    getNextPageParam: (lastPage, _pages, lastPageParam, pageParams) => {
      // Only the original first slice lacks pagination metadata. The
      // service accepts the last row the caller holds as a continuation.
      const next = lastPageParam === null
        ? (lastPage.data.alerts.length < lastPage.data.counts.total ? lastPage.data.alerts.at(-1)?.id : undefined)
        : lastPage.meta?.nextCursor;
      return next && !pageParams.includes(next) ? next : undefined;
    },
    staleTime: 60_000,
  });
}

/* ─── Shared chart/table helpers ────────────────────────────── */
// NOTE: chart options must be built during render (see components below) —
// a module-level `cartesianOptions()` would freeze the resolved CSS colours
// at import time and never follow a light/dark theme switch.

const NO_ATTENDANCE_RECORDS = 'لا سجلات حضور';
const NO_RESEARCH_PAPERS = 'لا بحوث بعد';

function qualityAttendanceKpi(attendance: Engagement['attendance']) {
  const measured = attendance.total > 0;
  return {
    caption: 'ATTENDANCE',
    label: 'معدل الحضور',
    value: measured ? Math.round(attendance.presentRate) : '—',
    unit: measured ? '٪' : undefined,
    empty: !measured,
    delta: measured ? countAr(attendance.total, ['حالة حضور واحدة', 'حالتا حضور', 'حالات حضور', 'حالة حضور']) : NO_ATTENDANCE_RECORDS,
    deltaTone: !measured ? 'neutral' : attendance.presentRate >= 75 ? 'positive' : attendance.presentRate >= 60 ? 'neutral' : 'danger',
    to: '/quality/courses?metric=attendance',
  } as const;
}

function QualityRateRow({ value, label, color, emptyHint }: { value: number | null; label: string; color: string; emptyHint: string }) {
  return value === null ? (
    <div className="progress-head"><span>{label}</span><span>{emptyHint}</span></div>
  ) : <ProgressBar value={value} label={label} color={color} />;
}

function weeklyActivityStatus(engagement: Engagement) {
  if (engagement.weeklyActiveEstimated === true) return 'يتضمّن تقديرات';
  if (engagement.weeklyActiveEstimated === false) return 'مرصود';
  return 'نوع القياس غير متاح';
}

function WeeklyActivity({ engagement }: { engagement: Engagement }) {
  const words = useTenantWords();
  const themeKey = useChartThemeKey();
  const values = engagement.weeklyActive ?? [];
  if (values.length === 0) return <p className="text-sm text-muted">لا بيانات نشاط لهذا الأسبوع.</p>;

  // The API returns ordered samples, not named weekdays or timestamps.
  // Preserve every sample and never invent a calendar date for one.
  const category = values.length === 7 ? 'اليوم' : 'القراءة';
  const labels = values.map((_, i) => formatNum(i + 1));
  const title = words.provider ? `عدد المتدرّبين النشطين يوميًا دون تكرار · ${weeklyActivityStatus(engagement)}` : `عدد الطلاب النشطين يوميًا دون تكرار · ${weeklyActivityStatus(engagement)}`;
  const peak = Math.max(...values);
  const summary = words.provider ? `الذروة: ${countAr(peak, ['متدرّب واحد', 'متدرّبان', 'متدرّبين', 'متدرّبًا'])}. القراءات من الأقدم إلى الأحدث.` : `الذروة: ${countAr(peak, ['طالب واحد', 'طالبان', 'طلاب', 'طالبًا'])}. القراءات من الأقدم إلى الأحدث.`;
  const cc = chartColors();
  const base = cartesianOptions();
  const options = {
    ...base,
    scales: {
      x: {
        ...base.scales?.x,
        // Category labels are short ordinals; allow canvas auto-skip at
        // phone widths while leaving all values in the exact-value table.
        type: 'category', reverse: true,
        ticks: { ...base.scales?.x?.ticks, autoSkip: true, maxRotation: 0 },
      },
      y: { ...base.scales?.y, type: 'linear', beginAtZero: true, reverse: false, position: 'right', ticks: { ...base.scales?.y?.ticks, precision: 0 } },
    },
  } as const;
  const sharedDataset = { label: words.provider ? 'المتدرّبون النشطون' : 'الطلاب النشطون', data: values };

  return (
    <div className="flex-col gap-2">
      <ChartFrame ariaLabel={title} height={220}>
        <Bar key={themeKey} aria-hidden="true" options={options as ChartOptions<'bar'>}
          data={{ labels, datasets: [{
            ...sharedDataset,
            backgroundColor: cc.accent,
            // Lime alone is too light against the paper plot. High-contrast
            // theme ink defines the bar edges without changing their heights.
            borderColor: cc.strongText,
            borderWidth: 2,
            borderSkipped: false,
          }] }} />
      </ChartFrame>
      <p className="text-sm text-muted">{summary}</p>
      <details className="dash-disclosure">
        <summary>عرض قيم النشاط</summary>
        <table className="table" aria-label={title}>
          <thead><tr><th scope="col">{category}</th><th scope="col">{words.provider ? 'المتدرّبون النشطون' : 'الطلاب النشطون'}</th></tr></thead>
          <tbody>{values.map((value, i) => (
            <tr key={i}><th scope="row"><bdi>{labels[i]}</bdi></th><td><bdi>{formatNum(value)}</bdi></td></tr>
          ))}</tbody>
        </table>
      </details>
    </div>
  );
}

/**
 * Read a --motion-duration-* token as milliseconds. Returns 0 when the
 * token is missing/unparsable so callers can fall back explicitly.
 * (Replicated from the wave 4-a DashboardPage helper — promote both
 * copies into a shared hooks module in a lib-owning wave.)
 */
/* CountIn + motionTokenMs live in the motion kit now (the r341/A-Medic
 * promotion of this file's byte-copy twin — see components/motion/CountIn). */


/* ════════════════════════════════════════════════════════════════
   R190 (D4): the StatStrip's own shape-matched skeleton — the
   KpiSkeleton's .metric boxes swapped for the strip's real cells so
   the pending → resolved handoff moves nothing (the OwnerDashboard
   loading-closure pattern, in-page because the shared States module
   is outside this wave's file scope).
   ════════════════════════════════════════════════════════════════ */
function StatStripSkeleton({ cells = 3 }: { cells?: number }) {
  return (
    <div className="stat-strip" aria-busy="true">
      {Array.from({ length: cells }).map((_, i) => (
        <div key={i} className="stat-cell">
          <Skeleton width={70} height={11} />
          <div style={{ marginBlock: 'var(--sp-1)' }}>
            <Skeleton width={90} height={28} />
          </div>
          <Skeleton width={120} height={11} />
        </div>
      ))}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Quality Dashboard
   ════════════════════════════════════════════════════════════════ */
const ENROLLMENT_RECORD_COUNT = 'عدد سجلات التسجيل';
const STUDENT_COUNT = 'عدد الطلاب';

export function QualityDashboardPage() {
  const words = useTenantWords();
  // Quality aggregates are scoped to the institution in the auth session.
  const institutionName = useAuthStore((state) => state.currentInstitution?.name.trim());
  const ov = useOverview();
  const eg = useEngagement();
  const al = useQualityAlerts();
  // Remounts each chart canvas when the light/dark theme flips.
  const themeKey = useChartThemeKey();

  // r299 (E item 7b): ONE header across pending/error/resolved — the
  // subtitle, meta line and read-only cue are payload-independent, so
  // every state carries the resolved copy. The former pending/error
  // subtitle «رؤية لحظية لسير العملية التعليمية في الجامعة.» was a
  // second, divergent string — the handoff moved text on load.
  const pageHeader = (
    /* R341 t06: the raw .page-header seat migrated onto the shared
       patterns PageHeader — the sector brow rides the eyebrow slot
       (re-voiced as the reference brow under .hr-scope, ds-core.css
       §A1) and the [01] gutter numeral rides the R319 index register
       (the same .page-index span, byte-identical, aria-hidden). */
    <PageHeader
      eyebrow="قطاع ضمان الجودة"
      title="لوحة الجودة"
      icon={BadgeCheck}
      meta={<>
        <span>على مستوى المؤسسة{institutionName && <>: <bdi>{institutionName}</bdi></>} · </span>
        {formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}
      </>}
      /* r299 (E item 1): the sector's own read-only cue — the former
         gold ShieldCheck «وصول قراءة فقط» badge retired (gold is
         achievements-only per the token discipline). R341 D10: the
         header CTA pair (the D8 teacher-family grammar) — navigation
         only (the sector authors nothing); the accent seat is the
         measured hover surface (.has-shell .btn.accent:hover, D6
         chrome.css §10). */
      actions={(
        <>
          <ReadOnlyBadge />
          <Link to="/quality/reports" className="btn primary sm">تقارير الجودة</Link>
        </>
      )}
    />
  );

  if (ov.isPending || eg.isPending) {
    return (
      <div className="page qlt-dashboard">
        <div className="hr-scope">
        {pageHeader}
        {/* r299 (E item 7a): the file's own StatStripSkeleton (five
            cells — the resolved strip's shape), not the inline twin. */}
        <SheetSection title="تنبيهات الجودة" className="qlt-sec">
          <ListSkeleton rows={3} />
        </SheetSection>
        <StatStripSkeleton cells={5} />
        {/* 4C-b: the pending skeleton mirrors the resolved board shape
            (main: chart + KPI ledger · side: attendance + alerts) so the
            handoff moves nothing (the loading-closure discipline). */}
        <div className="qlt-board qlt-section">
          <div className="qlt-board-main">
            <Card><ChartSkeleton /></Card>
            <Card><ListSkeleton rows={5} /></Card>
          </div>
          <div className="qlt-board-side">
            <Card><ChartSkeleton height={180} /></Card>
          </div>
        </div>
        </div>
      </div>
    );
  }
  if (ov.isError || !ov.data || eg.isError || !eg.data) {
    // r157 (6A9 #5): the early-error return keeps the page chrome
    // (.page + header + h1) — the retry used to land on a chrome-less
    // wall, so an API blip stripped the centre's bearings before the
    // retry offer. (QualityCourses below keeps its in-page ternary
    // below the header — chrome by construction.)
    // r299 (E item 9): page-level errors render the state BARE — the
    // untitled Card wrapper retired (one grammar across the sector:
    // bare under the header at page level, inside the section card
    // when the section owns the header chrome).
    return (
      <div className="page qlt-dashboard">
        <div className="hr-scope">
        {pageHeader}
        <ErrorState
          message="تعذَّر تحميل لوحة الجودة"
          error={ov.error ?? eg.error}
          onRetry={() => { ov.refetch(); eg.refetch(); }}
        />
        </div>
      </div>
    );
  }
  const d = ov.data;
  const e = eg.data;
  const watchTime = qualityWatchTime(e.videos);
  // Resolve chart colours/options during render so a theme flip (which
  // remounts the canvases via `key`) picks up fresh values — the old
  // module-level `const chartOpts = cartesianOptions()` froze at import time.
  const cc = chartColors();
  const opts = cartesianOptions();
  // Engagement returns ordered samples, not weekday names or dates.
  const weeklyValues = e.weeklyActive ?? [];
  const weeklyReadings = weeklyValues.map((value, i) => ({ label: formatNum(i + 1), value }));
  const weeklyStatus = weeklyActivityStatus(e);
  const weeklyTitle = words.provider ? 'عدد المتدرّبين النشطين يوميًا دون تكرار' : 'عدد الطلاب النشطين يوميًا دون تكرار';

  const attendance = e?.attendance ?? { presentRate: 0, lateRate: 0, absentRate: 0, total: 0 };
  // Use one overview snapshot for the distribution. Engagement rates keep
  // driving the existing KPI, but omit EXCUSED from that response's shape.
  const attendanceStatuses = [
    { label: 'حضور', count: d.attendance?.PRESENT ?? 0, color: cc.accent },
    { label: 'تأخر', count: d.attendance?.LATE ?? 0, color: cc.grid },
    { label: 'غياب', count: d.attendance?.ABSENT ?? 0, color: cc.strongText },
    { label: 'بعذر', count: d.attendance?.EXCUSED ?? 0, color: chartPalette()[2] ?? cc.warning },
  ];
  const distributionTotal = attendanceStatuses.reduce((sum, row) => sum + row.count, 0);
  const attendanceDistribution = attendanceStatuses.map((row) => ({
    ...row, rate: distributionTotal > 0 ? (row.count / distributionTotal) * 100 : 0,
  }));
  const dominantAttendance = attendanceDistribution.find((row) => row.rate >= 97);

  // KPI bars — every value derives from a real payload field:
  //   · معدل الحضور / مدة الفيديو المُشاهَدة  ← /quality/engagement
  //   · البحوث المكتملة                ← /quality/overview papers (GRADED+PUBLISHED ÷ total)
  // (The old hardcoded 68/82/91 bars presented numbers no API provides.)
  const paperTotal = Object.values(d.papers).reduce((s, n) => s + (n ?? 0), 0);
  const paperDone = (d.papers.GRADED ?? 0) + (d.papers.PUBLISHED ?? 0);
  const paperProgress = paperTotal > 0 ? (paperDone / paperTotal) * 100 : null;

  // Preserve the dashboard's three-alert preview. Keep critical alerts in
  // the overview; the reader can expand other recent alerts in place.
  const previewAlerts = al.data?.alerts.slice(0, 3) ?? [];
  const visibleAlerts = previewAlerts.filter((a, i) => i === 0 || a.severity === 'critical');
  const otherAlerts = previewAlerts.filter((a) => !visibleAlerts.includes(a));
  /* r395 round-0c #42 — the description is API prose with digit+percent
     units («نزل إلى 68٪ خلال أسبوعين»): the percent glyph reorders to the
     wrong side of the digits mid-sentence. Every numeric run rides the
     FSI…PDI isolation (the bidi() law, applied to prose). */
  const renderAlert = (a: QualityAlert) => (
    <AlertRow key={a.id} color={SEVERITY_TONE[a.severity]} icon={CATEGORY_ICON[a.category]}
      title={qualityAlertPreviewTitle(a.title)} description={bidiProse(a.description)} time={formatRelativeArShort(a.occurredAt)} />
  );

  return (
    <div className="page qlt-dashboard">
      <div className="hr-scope">
      {pageHeader}

      {/* The alert queue leads. Analytical summaries follow. */}
      <SheetSection
        index="01"
        caption="المتابعة"
        title="تنبيهات الجودة"
        className="qlt-sec"
        aside={<Link to="/quality/alerts" className="btn ghost sm">عرض كل التنبيهات</Link>}
      >
      {al.isPending ? (
        <ListSkeleton rows={3} />
      ) : al.isError ? (
        <ErrorState
          message="تعذّر تحميل التنبيهات"
          error={al.error}
          onRetry={() => void al.refetch()}
        />
      ) : !al.data || al.data.alerts.length === 0 ? (
        <EmptyState illustration="empty-notifications"
          icon={CheckCircle2}
          title="لا توجد تنبيهات"
          description="كل المؤشرات ضمن النطاق الطبيعي حالياً."
        />
      ) : (
        <>
          <div className="qlt-alert-list">
            {visibleAlerts.map(renderAlert)}
            {otherAlerts.length > 0 && (
              <details className="dash-disclosure">
                <summary>تنبيهات أخرى ({formatNum(otherAlerts.length)})</summary>
                {otherAlerts.map(renderAlert)}
              </details>
            )}
          </div>
        </>
      )}
      </SheetSection>

      {/* R359 (A3): the KPI BAND — the reference's dimension-string
          register (hairline-divided strip of huge mono numerals)
          replaces the narrow stacked strip. Values/payloads identical
          to the r189 StatStrip cells; every number still derives from
          a real payload field. */}
      <SheetSection index="02" caption="نظرة عامة" title="المؤشرات الأساسية" pad="none">
        <KpiBand className="quality-summary-band"
          items={[
            {
              index: '01',
              caption: 'STUDENTS',
              label: words.provider ? 'المتدرّبون النشطون' : 'الطلاب النشطون',
              value: d.users.STUDENT ?? 0,
              delta: 'إجمالي',
            },
            {
              index: '02',
              caption: 'FACULTY',
              label: words.provider ? 'المدرّبون' : 'هيئة التدريس',
              value: d.users.TEACHER ?? 0,
              delta: 'فاعلون',
              to: '/quality/professors',
            },
            {
              index: '03',
              caption: 'OFFERINGS',
              label: 'الشُّعَب الدراسية',
              value: d.offerings,
              delta: countAr(d.lectures, ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة']),
              to: '/quality/courses',
            },
            {
              index: '04',
              ...qualityAttendanceKpi(attendance),
            },
            {
              index: '05',
              caption: 'RESEARCH',
              label: 'بحوث مكتملة',
              value: paperProgress === null ? '—' : formatPctValue(paperProgress, 0),
              empty: paperProgress === null,
              delta: paperProgress === null ? NO_RESEARCH_PAPERS : `${formatNum(paperDone)} من ${formatNum(paperTotal)} بحثًا`,
            },
          ]}
        />
      </SheetSection>

      <div className="qlt-analysis">
          {/* r405 W5 opened these by default, but r416 measured the
              r351 word budget at 212 words @1440 (limit 180): the open
              disclosures render their section titles + the charts'
              visually-hidden data tables into body.innerText (~60
              words). Folding them (simulated 152) restores the budget;
              the KPI band + alerts above stay fully visible, and each
              disclosure still opens in place from its summary. */}
          <details className="dash-disclosure">
            <summary>النشاط الأسبوعي</summary>
            <SheetSection index="03" caption="النشاط" title="النشاط الأسبوعي" className="qlt-sec"
              aside={weeklyValues.length > 0 ? <span className="text-sm text-muted">{weeklyStatus}</span> : undefined}
            >
              {weeklyValues.length === 0 ? (
                <p className="text-sm text-muted">لا بيانات نشاط لهذا الأسبوع.</p>
              ) : (
                <>
                  <p className="text-sm text-muted">{weeklyTitle} · القراءات من الأقدم إلى الأحدث.</p>
                  <ChartFrame
                    ariaLabel={`${weeklyTitle} · ${weeklyStatus}`}
                    summary={words.provider ? `الذروة: ${countAr(Math.max(...weeklyValues), ['متدرّب واحد', 'متدرّبان', 'متدرّبين', 'متدرّبًا'])}. القراءات من الأقدم إلى الأحدث.` : `الذروة: ${countAr(Math.max(...weeklyValues), ['طالب واحد', 'طالبان', 'طلاب', 'طالبًا'])}. القراءات من الأقدم إلى الأحدث.`}
                    table={{
                      caption: `${weeklyTitle} · ${weeklyStatus}`,
                      columns: ['القراءة', words.provider ? 'المتدرّبون النشطون' : 'الطلاب النشطون'],
                      rows: weeklyReadings.map(({ label, value }) => [label, formatNum(value)]),
                    }}
                    height={220}
                  >
                    <Line
                      key={themeKey}
                      aria-hidden="true"
                      data={{
                        labels: weeklyReadings.map(({ label }) => label),
                        datasets: [{
                          label: words.provider ? 'المتدرّبون النشطون' : 'الطلاب النشطون',
                          data: weeklyValues,
                          borderColor: cc.accent,
                          backgroundColor: `color-mix(in srgb, ${cc.accent} 12%, transparent)`,
                          tension: 0.4,
                          fill: true,
                          borderWidth: 2,
                          pointRadius: 3,
                          pointHoverRadius: 5,
                          pointBackgroundColor: cc.accent,
                          ...(e.weeklyActiveEstimated ? { showLine: false, fill: false, pointRadius: 5, pointHoverRadius: 7 } : {}),
                        }],
                      }}
                      options={{
                        ...opts,
                        scales: {
                          ...opts.scales,
                          x: { ...opts.scales?.x, reverse: true },
                          y: { ...opts.scales?.y, reverse: false },
                        },
                      } as ChartOptions<'line'>}
                    />
                  </ChartFrame>
                </>
              )}
            </SheetSection>
          </details>

          {/* The ledger keeps ratios distinct from the separately counted
              enrollment records and students. */}
          <details className="dash-disclosure">
            <summary>تفصيل المؤشرات</summary>
            <SheetSection index="04" caption="القياس" title="مؤشرات الجودة الأساسية" className="qlt-sec">
              <div className="qlt-kpi-ledger">
                <QualityRateRow value={attendance.total > 0 ? attendance.presentRate : null} label="معدل الحضور التراكمي" color="var(--success)" emptyHint={NO_ATTENDANCE_RECORDS} />
                <ProgressBar value={watchTime} label="نسبة مدة الفيديو المُشاهَدة" color="var(--terminal-focus)" />
                <dl className="qlt-enrollment-counts flex-col gap-2">
                  <div className="progress-head">
                    <dt>{ENROLLMENT_RECORD_COUNT}</dt>
                    <dd><bdi className="font-mono">{formatNum(e.enrollments)}</bdi></dd>
                  </div>
                  <div className="progress-head">
                    <dt>{words.provider ? 'عدد المتدرّبين' : STUDENT_COUNT}</dt>
                    <dd><bdi className="font-mono">{formatNum(e.totalStudents)}</bdi></dd>
                  </div>
                </dl>
                <QualityRateRow value={paperProgress} label="نسبة البحوث المكتملة التقييم" color="var(--terminal-focus)" emptyHint={NO_RESEARCH_PAPERS} />
              </div>
            </SheetSection>
          </details>
          <details className="dash-disclosure">
            <summary>توزيع الحضور</summary>
            <SheetSection index="05" caption="الحضور" title="توزيع الحضور" className="qlt-sec">
              {distributionTotal === 0 ? (
                <p className="text-sm text-muted">لا توجد سجلات حضور لعرض توزيعها.</p>
              ) : dominantAttendance ? (
                <div className="flex-col gap-4">
                  <ProgressBar value={dominantAttendance.rate} label={dominantAttendance.label} color={dominantAttendance.color} />
                  <p className="text-sm text-muted">
                    {attendanceDistribution.filter((row) => row !== dominantAttendance).map((row, index) => (
                      <span key={row.label}>{index > 0 && ' · '}{row.label} <bdi>{formatPctValue(row.rate, 1)}</bdi></span>
                    ))}
                  </p>
                  <p className="text-xs text-subtle">
                    كل السجلات تقريباً بوضع واحد؛ يظهر المخطط الدائريّ فور تنوّع حالات الحضور.
                  </p>
                </div>
              ) : (
                <ChartFrame
                  ariaLabel={`توزيع الحضور: ${attendanceDistribution.map((row) => `${row.label} ${formatPctValue(row.rate, 1)}`).join('، ')}`}
                  table={{
                    caption: 'توزيع الحضور',
                    columns: ['الحالة', 'عدد السجلات', 'النسبة'],
                    rows: attendanceDistribution.map((row) => [row.label, row.count, formatPctValue(row.rate, 1)]),
                  }}
                  height={220}
                >
                  <Doughnut
                    key={themeKey}
                    aria-hidden="true"
                    data={{
                      labels: attendanceDistribution.map((row) => `${row.label} ${formatPctValue(row.rate, 1)}`),
                      datasets: [{
                        data: attendanceDistribution.map((row) => row.rate),
                        backgroundColor: attendanceDistribution.map((row) => row.color),
                        borderColor: cc.surface,
                        borderWidth: 2,
                      }],
                    }}
                    options={radialOptions({ legend: true, cutout: '65%' })}
                  />
                </ChartFrame>
              )}
            </SheetSection>
          </details>
      </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Quality Courses
   ════════════════════════════════════════════════════════════════ */
export function QualityCoursesPage() {
  const words = useTenantWords();
  // 5-B4 (5-A8 §5 row 11): ?metric=attendance|completion lands the roster
  // pre-filtered from the dashboard's KPIs — a new metric column sorted
  // worst-first (server), nulls rendered as honest «لا بيانات».
  const [searchParams, setSearchParams] = useSearchParams();
  const metricParam = searchParams.get('metric');
  const metric = metricParam === 'attendance' || metricParam === 'completion' ? metricParam : undefined;
  // r183-B5 (A8 wave-A P2-2 recurrence — the silent-capped roster): the
  // standard roster search (the AdminCoursesPage `q` contract) debounced
  // 300ms — the term runs SERVER-side (course name/code) and the count
  // line reads meta.total, so take:50 is a visible cap, never a silent
  // truncation. Real timers in tests (the AdminGovernancePages pattern).
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const appliedQ = useRef(debouncedQ);
  useEffect(() => {
    const t = setTimeout(() => {
      const next = q.trim();
      if (next === appliedQ.current) return;
      appliedQ.current = next;
      setDebouncedQ(next);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const clearSearch = () => {
    appliedQ.current = '';
    setQ('');
    setDebouncedQ('');
  };
  const c = useQualityCourses(metric, debouncedQ || undefined);
  const courses = c.data?.data;
  const total = c.data?.meta?.total;
  // r299 (E item 8): the professors roster's ≤1024 compact band, applied
  // to the courses table — the ?metric= drill reaches 8 columns and the
  // tablet band sideways-scrolled inside .table-wrap (the audit's
  // column-diet option). At ≤1024 the teacher folds under the course
  // identity and lectures+files merge into ONE «النشاط التعليميّ»
  // column (8 → 6). jsdom's matchMedia stub returns matches:false, so
  // unit tests keep exercising the desktop path (same contract as the
  // professors band hook).
  const compact = useCompactRosterBand();
  const metricLabel = metric === 'attendance' ? 'معدل الحضور' : 'إكمال المحاضرات';
  const metricValue = (o: QualityCourse): number | null | undefined =>
    metric === 'attendance' ? o.metrics?.attendanceRate : o.metrics?.completionRate;
  return (
    <div className="page">
      <div className="hr-scope">
      {/* R341 t06: migrated onto the shared patterns PageHeader — the
          sector brow rides the eyebrow slot, [02] the index register. */}
      <PageHeader icon={BookCheck}
        eyebrow="قطاع ضمان الجودة"
        title={words.provider ? 'جودة الدورات' : 'جودة المقرّرات'}
        /* r351 A2 (Q3): the plain-view description retired — the roster
         * explains itself; the ?metric= drill-down keeps its sort-order
         * line (pinned, real data). */
        keepDescription description={metric
          ? words.provider ? `${metricLabel} لكل دورة · مرتَّبة من الأدنى أولاً` : `${metricLabel} لكل مقرّر · مرتَّبة من الأدنى أولاً`
          : undefined}
        /* 4C-b: the oversight read-only cue (the sector has no
           authoring). R341 D10: the header CTA pair (navigation-only,
           the D8 grammar). */
        actions={(
          <>
            <ReadOnlyBadge />
            <Link to="/quality/professors" className="btn accent sm">{words.provider ? 'تقييم المدرّبين' : 'تقييم الأساتذة'}</Link>
            <Link to="/quality/engagement" className="btn ghost sm">الانخراط والحضور</Link>
          </>
        )}
      />

      {/* R359 final — the KPI band: the roster's own honest counts (the
          server meta.total — falling back to the visible rows when an
          older payload carries no meta — and the current window). */}
      <KpiBand
        items={[
          { index: '01', caption: 'COURSES', label: words.provider ? 'إجمالي الدورات' : 'إجمالي المقرّرات', value: total ?? courses?.length ?? 0, empty: c.isPending || c.isError },
          { index: '02', caption: 'SHOWN', label: words.provider ? 'دورات معروضة حالياً' : 'مقرّرات معروضة حالياً', value: courses?.length ?? 0, empty: c.isPending || c.isError },
        ]}
      />

      {c.isPending ? (
        /* r365 (loading mirror §3/§6-4): the pending mirror keeps the
         * resolved board's frame — the two-cell count band rides above
         * the framed roster skeleton (the family's band-mirror pattern,
         * cf. the professors page), so the handoff moves nothing. */
        <>
          <StatStripSkeleton cells={2} />
          <SheetSection index="01" caption="ACTIVE COURSES" title={words.provider ? 'الدورات النشطة' : 'المقرّرات النشطة'} className="qlt-sec">
            <TableSkeleton rows={4} cols={8} />
          </SheetSection>
        </>
      ) :
       c.isError ? <ErrorState message={words.provider ? 'تعذّر تحميل قائمة الدورات' : 'تعذّر تحميل قائمة المقرّرات'} error={c.error} onRetry={() => c.refetch()} /> : (
        /* 5-A8 §6 step 6 (rhythm): the roster is the page's primary
         * section — it takes the breath after the KPI band. R359 (A3):
         * the roster sits FRAMED; the count chip + the drill's reset
         * verb ride the head rule's aside slot. The table itself keeps
         * the shared .table.tbl-stack DOM — its mobile data-label
         * contract and the «اكتمال المحتوى» header tooltip are pinned
         * (QualityPages-rosters). */
        <SheetSection
          index="01"
          caption="ACTIVE COURSES"
          title={words.provider ? 'الدورات النشطة' : 'المقرّرات النشطة'}
          className="qlt-sec"
          aside={total != null || metric ? (
            <>
              {total != null && (
                <span className="hr-section-count">
                  {words.provider ? `${countAr(total, ['دورة واحدة', 'دورتان', 'دورات', 'دورة'])}${debouncedQ ? ' مطابقة للبحث' : ''}${courses && courses.length < total ? ` · تُعرض أول ${courses.length}` : ''}` : `${countAr(total, ['مقرّر واحد', 'مقرّران', 'مقرّرات', 'مقرّراً'])}${debouncedQ ? ' مطابقة للبحث' : ''}${courses && courses.length < total ? ` · تُعرض أول ${courses.length}` : ''}`}
                </span>
              )}
              {metric && (
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => setSearchParams({})}
                >
                  <Icon icon={X} size={16} />
                  عرض الجدول الكامل
                </button>
              )}
            </>
          ) : undefined}
        >
          {/* R304: the roster search chrome — now the family-owned
              .tq-toolbar/.tq-search pill (migrated off the borrowed
              admin-students-* chrome) wired to the debounced
              server-side `q`. R305 DS (§D): .hr-toolbar joins for
              the one placement grammar. */}
          <div className="tq-toolbar hr-toolbar">
            <div className="tq-search">
              <Icon icon={Search} size={16} />
              <input
                type="search"
                placeholder="ابحث بالاسم أو الكود…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="tq-search-input"
                aria-label={words.provider ? 'البحث في الدورات' : 'البحث في المقرّرات'}
              />
            </div>
          </div>
          {!courses?.length ? (
            <EmptyState
              illustration="empty-list"
              icon={BookOpen}
              title={debouncedQ ? 'لا نتائج مطابقة' : words.provider ? 'لا توجد دورات نشطة بعد' : 'لا توجد مقرّرات نشطة بعد'}
              /* r351 A2 (Q3): empty-state prose retired — the title + reset
               * action suffice. */
              description=""
              action={debouncedQ ? (
                <button type="button" className="btn ghost sm" onClick={clearSearch}>
                  <Icon icon={X} size={16} />
                  مسح البحث
                </button>
              ) : undefined}
            />
          ) : (
          <div className="table-wrap">
            {/* tbl-stack (A8 P1-1): the roster collapses to labelled cards
                on phones — same .table-wrap > .table.tbl-stack pattern as
                every admin roster (OwnerUsersPage reference). 4C-b: the
                page-scoped qlt-table restyle keeps the ONE shared DOM —
                mono tabular metric columns, identity cell (name + code)
                leading. R305 DS (§D): .hr-table layers the filled
                header + denser hairline rows over the shared recipe. */}
            <table className="table tbl-stack qlt-table hr-table">
              <thead>
                <tr>
                  <th scope="col">{words.provider ? 'الدورة' : 'المقرّر'}</th>
                  {!compact && <th scope="col">{words.provider ? 'المدرّب' : 'الأستاذ'}</th>}
                  <th scope="col">{words.provider ? 'الدفعة' : 'الفصل'}</th>
                  <th scope="col">{words.provider ? 'المتدرّبون' : 'الطلاب'}</th>
                  {!compact && <th scope="col">المحاضرات</th>}
                  {!compact && <th scope="col">الملفات</th>}
                  {compact && (
                    <th scope="col" title={words.provider ? 'محاضرات الدورة وملفاتها المرفوعة' : 'محاضرات المقرّر وملفاته المرفوعة'}>النشاط التعليميّ</th>
                  )}
                  {metric && <th scope="col" className="tbl-num">{metricLabel}</th>}
                  {/* A8 P2-4: this is an estimated completion index, not
                      a measured “quality” — renamed + weights surfaced so
                      the number names its own formula. */}
                  <th scope="col" title="تقدير اكتمال المحتوى: كل محاضرة 20 نقطة، كل ملف 5، كل واجب 10. بحدّ أقصى 100">اكتمال المحتوى</th>
                </tr>
              </thead>
              <tbody>
                {courses!.map((o) => {
                  const score = Math.min(100, o._count.lectures * 20 + o._count.materials * 5 + o._count.assignments * 10);
                  // Score 0 = no content yet — a neutral state, never a
                  // danger register (A8 P2-4: red “0%” spent the danger
                  // color on “no data”). r299 (E item 6): typed tones —
                  // the `as never` casts retired. R305 DS (§D): the
                  // bands ride the .hr-chip vocabulary verbatim.
                  const tone = completionChipTone(score);
                  const mv = metric ? metricValue(o) : undefined;
                  return (
                    <tr key={o.id}>
                      <td className="tbl-strong" data-label={words.provider ? 'الدورة' : 'المقرّر'}>
                        {/* 4C-b: identity leads — name prominent, Latin
                            code bidi-isolated under it. r299 (E item 8):
                            at ≤1024 the teacher folds under the identity
                            (the professors band's rank fold). */}
                        <div className="qlt-course-name ulara-lc-2 ulara-break">{o.course.name}</div>
                        <div className="qlt-course-code ulara-break"><bdi>{o.course.code}</bdi></div>
                        {compact && (
                          <div className="text-xxs text-subtle">{words.title}{o.teacher.firstName} {o.teacher.lastName}</div>
                        )}
                      </td>
                      {!compact && <td data-label={words.provider ? 'المدرّب' : 'الأستاذ'}>{words.title}{o.teacher.firstName} {o.teacher.lastName}</td>}
                      <td className="font-mono text-xs" data-label={words.provider ? 'الدفعة' : 'الفصل'}><bdi>{o.term}</bdi></td>
                      <td className="tbl-num" data-label={words.provider ? 'المتدرّبون' : 'الطلاب'}>{o._count.enrollments}</td>
                      {!compact ? (
                        <>
                          <td className="tbl-num" data-label="المحاضرات">{o._count.lectures}</td>
                          <td className="tbl-num" data-label="الملفات">{o._count.materials}</td>
                        </>
                      ) : (
                        <td className="qlt-course-activity" data-label="النشاط التعليميّ">
                          <div>{countAr(o._count.lectures, ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة'])}</div>
                          <div className="text-xxs text-subtle">{countAr(o._count.materials, ['ملف واحد', 'ملفان', 'ملفات', 'ملفاً'])}</div>
                        </td>
                      )}
                      {metric && (
                        <td className="tbl-num qlt-course-metric" data-label={metricLabel}>
                          {mv == null
                            ? <span className="hr-chip">لا بيانات</span>
                            : <span className="hr-chip" data-tone={completionChipTone(mv)}><bdi>{formatPctValue(mv, 0)}</bdi></span>}
                        </td>
                      )}
                      <td data-label="اكتمال المحتوى">
                        {score === 0
                          ? <span className="hr-chip">لا محتوى بعد</span>
                          : <span className="hr-chip" data-tone={tone}><bdi>{formatPctValue(score, 0)}</bdi></span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </SheetSection>
      )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Professor Evaluation
   ════════════════════════════════════════════════════════════════ */

/**
 * ≤1024px band (5-A8 P2-2): the 8-column roster sideways-scrolled
 * 164px at 768 (and still 28px at 1024) because .tbl-stack only arms
 * at ≤640. The audit's column-diet option, implemented TSX-side: at
 * ≤1024 the rank folds under the name and the files count joins the
 * courses count (8 → 6 columns, ~665px — fits the 666px wrap at 768).
 * jsdom's matchMedia stub returns matches:false, so unit tests keep
 * exercising the desktop path (same contract as GlobalSearch's band
 * hook).
 * R341 deadcode reconciliation: this was a byte-copy of AdminPages'
 * `useCompactRosterBand` (the D10 rebuild duplicated the hook instead
 * of importing it — knip saw AdminPages' export go unused AND jscpd
 * counted the copy). The r183-B5 pin mandates the export lives in
 * AdminPages.tsx; the quality professor roster imports it — same
 * hook, same ≤1024px band contract, one definition.
 */

export function QualityProfessorsPage() {
  const words = useTenantWords();
  // r183-B5 (A8 wave-A P2-2 recurrence): the standard roster search (the
  // AdminCoursesPage `q` contract, debounced 300ms) — the term runs
  // SERVER-side (first/last name) and the roster count reads meta.total
  // (count before take:100), so the cap is visible, never silent.
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const appliedQ = useRef(debouncedQ);
  useEffect(() => {
    const t = setTimeout(() => {
      const next = q.trim();
      if (next === appliedQ.current) return;
      appliedQ.current = next;
      setDebouncedQ(next);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const clearSearch = () => {
    appliedQ.current = '';
    setQ('');
    setDebouncedQ('');
  };
  const p = useProfessors(debouncedQ || undefined);
  // 5-B4 (5-A8 §5 row 12 — client filter): «بحاجة لمتابعة» filters the
  // roster to compliance < 50% instead of dead-ending on the count.
  const [lowOnly, setLowOnly] = useState(false);
  const compact = useCompactRosterBand();
  if (p.isPending) {
    return (
      <div className="page">
        <div className="hr-scope">
        {/* R341 t06: migrated onto the shared patterns PageHeader — the
            sector brow rides the eyebrow slot, [03] the index register. */}
        <PageHeader icon={Star}
          eyebrow="قطاع ضمان الجودة"
          title={words.provider ? 'تقييم المدرّبين' : 'تقييم الأساتذة'}
          /* r351 A2 (Q3): the metrics-listing description retired — the
           * KPI band names its own metrics. */
          actions={<ReadOnlyBadge />}
        />
        <StatStripSkeleton cells={3} />
        {/* The pending mirror keeps the resolved roster's frame. */}
        <SheetSection index="01" caption="FACULTY ROSTER" title={words.provider ? 'المدرّبون' : 'هيئة التدريس'} className="qlt-sec">
          <TableSkeleton rows={5} cols={8} />
        </SheetSection>
        </div>
      </div>
    );
  }
  // r157 (6A9 #5): same chrome-keeping discipline as the dashboard —
  // the early-error return wraps .page + header + h1 so the retry sits
  // inside the page the specialist landed on, not a chrome-less wall.
  // r299 (E item 9): the state renders BARE (the untitled Card wrapper
  // retired — one page-level error grammar across the sector).
  if (p.isError || !p.data) {
    return (
      <div className="page">
        <div className="hr-scope">
        {/* R341 t06: migrated onto the shared patterns PageHeader — the
            sector brow rides the eyebrow slot, [03] the index register. */}
        <PageHeader icon={Star}
          eyebrow="قطاع ضمان الجودة"
          title={words.provider ? 'تقييم المدرّبين' : 'تقييم الأساتذة'}
          /* r351 A2 (Q3): the metrics-listing description retired — the
           * KPI band names its own metrics. */
          actions={<ReadOnlyBadge />}
        />
        <ErrorState message={words.provider ? 'تعذّر تحميل قائمة المدرّبين' : 'تعذّر تحميل قائمة الأساتذة'} error={p.error} onRetry={() => p.refetch()} />
        </div>
      </div>
    );
  }

  const professors = p.data.data;
  const total = p.data.meta?.total;
  // Each measure has its own evidence. Missing flags do not confirm measurement.
  const measuredSat = professors.filter((t) => t.satisfactionEstimated === false);
  const measuredResp = professors.filter((t) => t.responseHoursEstimated === false);
  const avgSat = measuredSat.length
    ? measuredSat.reduce((s, t) => s + t.satisfaction, 0) / measuredSat.length
    : null;
  const avgResp = measuredResp.length
    ? measuredResp.reduce((s, t) => s + t.responseHours, 0) / measuredResp.length
    : null;
  const hasUnverified = measuredSat.length < professors.length || measuredResp.length < professors.length;
  const lowComp = professors.filter((t) => t.compliance < 50).length;
  const visible = lowOnly ? professors.filter((t) => t.compliance < 50) : professors;
  const searching = debouncedQ !== '';

  return (
    <div className="page">
      <div className="hr-scope">
      {/* R341 t06: migrated onto the shared patterns PageHeader — the
          sector brow rides the eyebrow slot, [03] the index register.
          The estimated-metrics honesty note stays description-only
          (it needs the resolved payload, so pending/error keep the
          plain line — the per-state copy is unchanged). */}
      <PageHeader icon={Star}
        eyebrow="قطاع ضمان الجودة"
        title={words.provider ? 'تقييم المدرّبين' : 'تقييم الأساتذة'}
        keepDescription description={hasUnverified
          ? 'تعتمد المتوسطات على القيم المقاسة فقط؛ ولا تدخل فيها القيم التقديرية أو غير المؤكدة.'
          : undefined}
        /* R341 D10: the header CTA pair (navigation-only, the D8 grammar). */
        actions={(
          <>
            <ReadOnlyBadge />
            <Link to="/quality/courses" className="btn accent sm">{words.provider ? 'جودة الدورات' : 'جودة المقرّرات'}</Link>
            <Link to="/quality/dashboard" className="btn ghost sm">لوحة الجودة</Link>
          </>
        )}
      />

      {/* R190 (D4): the KPI band — was the grid-3 icon-tile band (the
          audit's "identical icon-box grid" read), then the typographic
          strip; R359 final re-keys it onto the band register (count-in
          numerals, real Latin classifications, the follow-up delta in
          the semantic tone). The «بحاجة لمتابعة» FILTER affordance
          stays in the toolbar below as a pressed pill (the pinned
          toggle contract lives there). */}
      <KpiBand
        items={[
          {
            index: '01',
            caption: 'SATISFACTION',
            label: words.provider ? 'متوسط رضا المتدرّبين' : 'متوسط رضا الطلاب',
            value: avgSat == null ? '—' : Math.round(avgSat * 10) / 10,
            delta: 'من 5.0',
          },
          {
            index: '02',
            caption: 'RESPONSE',
            label: 'متوسط الاستجابة',
            value: avgResp == null ? '—' : Math.round(avgResp),
            unit: avgResp == null ? undefined : 'س',
            delta: words.provider ? 'على رسائل المتدرّبين' : 'على رسائل الطلاب',
          },
          {
            index: '03',
            caption: 'FOLLOW-UP',
            label: 'بحاجة لمتابعة',
            value: lowComp,
            delta: 'التزام أقلّ من 50%',
            deltaTone: lowComp > 0 ? 'danger' : undefined,
          },
        ]}
      />

      {/* 5-A8 §6 step 6 (rhythm): the roster is the page's primary
          section — it takes the breath after the KPI band. R359 (A3):
          the roster sits FRAMED; the count chip rides the head rule's
          aside slot. The 8-column table keeps the shared
          .table.tbl-stack DOM — its data-label contract and the
          gold-ink satisfaction cell are pinned (QualityPages-rosters /
          QualityDashboard). */}
      <SheetSection
        index="01"
        caption="FACULTY ROSTER"
        title={lowOnly ? `${words.provider ? 'المدرّبون' : 'هيئة التدريس'} · بحاجة لمتابعة (${lowComp})` : words.provider ? 'المدرّبون' : 'هيئة التدريس'}
        className="qlt-sec"
        aside={total != null ? (
          <span className="hr-section-count">
            {words.provider ? `${countAr(total, ['مدرّب واحد', 'مدرّبان', 'مدرّبين', 'مدرّباً'])}${searching ? ' مطابقة للبحث' : ''}${professors.length < total ? ` · تُعرض أول ${professors.length}` : ''}` : `${countAr(total, ['أستاذ واحد', 'أستاذان', 'أساتذة', 'أستاذاً'])}${searching ? ' مطابقة للبحث' : ''}${professors.length < total ? ` · تُعرض أول ${professors.length}` : ''}`}
          </span>
        ) : undefined}
      >
        {/* R304: the roster search chrome — the family-owned
            .tq-toolbar/.tq-search pill (migrated off the borrowed
            admin-students-* chrome) wired to the debounced server-side
            `q`, plus R190 (D4): the «بحاجة لمتابعة» filter as a pressed
            pill — the former icon-tile KPI toggle, now where filters
            live. r299 (E item 5): the toolbar stays up even when the
            roster is empty (searched or not) — a fresh institution
            reads an honest empty state below, never a header-only
            table. R305 DS (§D): .hr-toolbar joins for the one
            placement grammar; the pressed pill reads the ember. */}
        <div className="tq-toolbar hr-toolbar">
          <div className="tq-search">
            <Icon icon={Search} size={16} />
            <input
              type="search"
              placeholder={words.provider ? 'ابحث باسم المدرّب…' : 'ابحث باسم الأستاذ…'}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="tq-search-input"
              aria-label={words.provider ? 'البحث في المدرّبين' : 'البحث في الأساتذة'}
            />
          </div>
          {lowComp > 0 && (
            <button
              type="button"
              className={`filter-pill${lowOnly ? ' on' : ''}`}
              aria-pressed={lowOnly}
              onClick={() => setLowOnly((v) => !v)}
              title={lowOnly ? words.provider ? 'عرض جميع المدرّبين' : 'عرض جميع الأساتذة' : words.provider ? 'عرض المدرّبين بحاجة لمتابعة فقط' : 'عرض الأساتذة بحاجة لمتابعة فقط'}
            >
              بحاجة لمتابعة
              <span className="filter-pill-count">{lowComp}</span>
            </button>
          )}
        </div>
        {professors.length === 0 ? (
          searching ? (
            <EmptyState
              illustration="empty-search"
              icon={School}
              title="لا نتائج مطابقة"
              /* r351 A2 (Q3): empty-state prose retired — the title +
                 * reset action suffice. */
              description=""
              action={(
                <button type="button" className="btn ghost sm" onClick={clearSearch}>
                  <Icon icon={X} size={16} />
                  مسح البحث
                </button>
              )}
            />
          ) : (
            /* r299 (E item 5): zero professors, no search — the honest
               zero-state (the old page rendered a toolbar-less,
               header-only empty table for a fresh institution). */
            <EmptyState
              illustration="empty-list"
              icon={School}
              title={words.provider ? 'لا مدرّبين بعد' : 'لا أساتذة بعد'}
              /* r351 A2 (Q3): empty-state prose retired — the title speaks. */
              description=""
            />
          )
        ) : (
          <>
        {lowOnly && (
          <div className="qlt-filter-note ulara-break">
            {/* R305 DS (§D): the filter state rides the chip lexicon. */}
            <span className="hr-chip" data-tone="danger">مصفّى: التزام أقلّ من 50%</span>
            <button type="button" className="btn ghost sm" onClick={() => setLowOnly(false)}>
              <Icon icon={X} size={16} />
              {words.provider ? 'عرض جميع المدرّبين' : 'عرض جميع الأساتذة'}
            </button>
          </div>
        )}
        {/* tbl-stack (A8 P1-1): 8 columns sideways-scrolled 524px at
            390px — the roster now collapses to labelled cards like the
            admin siblings. At ≤1024 the compact diet (above) keeps the
            tablet band inside the wrap. R305 DS (§D): .hr-table
            layers the filled header + denser hairline rows. */}
        {/* r360 F3 — the scrollable-region-focusable floor (axe
            wcag2a/2aa @768/1024): the 8-column roster sideways-scrolls
            inside this wrap, so keyboard users get focus + arrow-scroll
            parity (the universal focus ring rides base.css). Same
            contract as the landing's snap belt. */}
        <div className="table-wrap" tabIndex={0} role="region" aria-label={words.provider ? 'جدول المدرّبين. قابل للتمرير جانبيًا' : 'جدول هيئة التدريس. قابل للتمرير جانبيًا'}>
          <table className="table tbl-stack qlt-roster hr-table">
            <thead>
              <tr>
                <th scope="col">{words.provider ? 'المدرّب' : 'الأستاذ'}</th>
                {!words.provider && <th scope="col">الكلّيّة / القسم</th>}
                {!compact && !words.provider && <th scope="col">الرتبة</th>}
                {!compact ? <th scope="col">{words.provider ? 'الدورات' : 'المقرّرات'}</th> : <th scope="col" title={words.provider ? 'الدورات التي يقدّمها والملفات المرفوعة' : 'المقرّرات التي يدرّسها والملفات المرفوعة'}>النشاط التعليميّ</th>}
                {!compact && <th scope="col">الملفات المرفوعة</th>}
                <th scope="col" title={words.provider ? 'قيمة تقديرية. ليست قياساً فعلياً حتى تفعيل استطلاعات المتدرّبين' : 'قيمة تقديرية. ليست قياساً فعلياً حتى تفعيل استطلاعات الطلاب'}>{words.provider ? 'رضا المتدرّبين' : 'رضا الطلاب'}{' '} <span className="text-xxs text-subtle">تقديري</span></th>
                <th scope="col" title="قيمة تقديرية. ليست قياساً فعلياً حتى تفعيل قياس أزمنة الردّ">زمن الاستجابة <span className="text-xxs text-subtle">تقديري</span></th>
                <th scope="col">الالتزام</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((t) => {
                // r299 (E item 6): the typed compliance band (75/50) —
                // the `as never` cast retired. R305 DS (§D): the
                // band rides the .hr-chip vocabulary verbatim.
                const compTone = complianceChipTone(t.compliance);
                return (
                  <tr key={t.id}>
                    <td data-label={words.provider ? 'المدرّب' : 'الأستاذ'}>
                      <div className="flex items-center gap-2">
                        {/* r187 (a11y): was a hand-rolled .avatar div — the
                            twin of the AdminExtraPages fix: bypassed
                            avatarInk, so grey grounds measured 3.91:1
                            (--accent-fg). UserAvatar gates the ink; the
                            undefined-color fallback keeps the accent
                            ground via the CSS pair (accent/accent-fg). */}
                        <UserAvatar size={28} initials={t.avatarInitials ?? `${t.firstName[0] ?? ''}${t.lastName[0] ?? ''}`} color={t.avatarColor ?? undefined} />
                        <div>
                          <div className="tbl-strong">{words.title}{t.firstName} {t.lastName}</div>
                          <div className="text-xxs text-subtle">
                            {compact
                              ? words.provider ? t.specialty : `${RANK_LABEL[t.rank] ?? t.rank} · ${t.specialty}`
                              : t.specialty}
                          </div>
                        </div>
                      </div>
                    </td>
                    {!words.provider && <td data-label="الكلّيّة / القسم">
                      <div>{t.faculty}</div>
                      <div className="text-xxs text-subtle">{t.department}</div>
                    </td>}
                    {!compact && !words.provider && <td data-label="الرتبة"><span className="hr-chip">{RANK_LABEL[t.rank] ?? t.rank}</span></td>}
                    {!compact ? (
                      <td className="tbl-num" data-label={words.provider ? 'الدورات' : 'المقرّرات'}>{t.offerings}</td>
                    ) : (
                      <td data-label="النشاط التعليميّ">
                        <div>{countAr(t.offerings, [words.provider ? 'دورة واحدة' : 'مقرّر واحد', words.provider ? 'دورتان' : 'مقرّران', words.provider ? 'دورات' : 'مقرّرات', words.provider ? 'دورة' : 'مقرّراً'])}</div>
                        <div className="text-xxs text-subtle">{countAr(t.totals.materials, ['ملف واحد', 'ملفان', 'ملفات', 'ملفاً'])}</div>
                      </td>
                    )}
                    {!compact && <td className="tbl-num" data-label="الملفات المرفوعة">{t.totals.materials}</td>}
                    {/* r299 (E item 6): the estimated metrics ride the
                        unified numeral surface — satisfaction keeps its
                        one-decimal 0-5 scale (the KPI band's «من 5.0»
                        convention), and the response time reads as a
                        counted noun instead of the clipped «6س». */}
                    <td className="tbl-num" data-label={words.provider ? 'رضا المتدرّبين' : 'رضا الطلاب'} style={{ color: 'var(--w-amber-text)' }}>
                      <Icon icon={Star} size={16} /> {formatNum(t.satisfaction, { maximumFractionDigits: 1 })}
                      {t.satisfactionEstimated && <span className="qlt-row-estimate text-xxs text-muted">تقديري</span>}
                    </td>
                    <td className="tbl-num" data-label="زمن الاستجابة">
                      {countAr(t.responseHours, ['ساعة', 'ساعتين', 'ساعات', 'ساعة'])}
                      {t.responseHoursEstimated && <span className="qlt-row-estimate text-xxs text-muted">تقديري</span>}
                    </td>
                    <td data-label="الالتزام">
                      <div className="q-compliance">
                        <ProgressBar value={t.compliance} showValue={false} ariaLabel={words.provider ? `التزام ${t.firstName} ${t.lastName}` : `التزام د. ${t.firstName} ${t.lastName}`} />
                        <span className="hr-chip" data-tone={compTone}><bdi>{formatPctValue(t.compliance)}</bdi></span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
          </>
        )}
      </SheetSection>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Engagement & Attendance
   ════════════════════════════════════════════════════════════════ */
export function QualityEngagementPage() {
  const words = useTenantWords();
  const e = useEngagement();
  // Page chrome stays up in every state — loading and error keep the
  // header (audit 0-e P2-39: siblings must not drop it mid-load).
  const pageHeader = (
    /* R341 t06: migrated onto the shared patterns PageHeader — the
       sector brow rides the eyebrow slot, [04] the index register. */
    <PageHeader icon={Activity}
      eyebrow="قطاع ضمان الجودة"
      title="الانخراط والحضور"
      /* r351 A2 (Q3): header description retired — the KPI band explains the page. */
      /* R341 D10: the header CTA pair (navigation-only, the D8 grammar). */
      actions={(
        <>
          <ReadOnlyBadge />
          <Link to="/quality/courses" className="btn accent sm">{words.provider ? 'جودة الدورات' : 'جودة المقرّرات'}</Link>
          <Link to="/quality/reports" className="btn ghost sm">تقارير الجودة</Link>
        </>
      )}
    />
  );
  if (e.isPending) {
    return (
      <div className="page">
        <div className="hr-scope">
        {pageHeader}
        <StatStripSkeleton cells={4} />
        {/* r365 (loading mirror §3/§6-4): the pending split rides the
         * resolved anatomy — the framed WEEKLY ACTIVITY chart cell + the
         * VIEWING ANALYSIS ledger, so the handoff moves nothing. The
         * bare Card pair flashed the retired card register. */}
        <div className="sg-split">
          <SheetSection index="01" caption="WEEKLY ACTIVITY" title="النشاط الأسبوعي" className="qlt-sec">
            <ChartSkeleton height={240} />
          </SheetSection>
          <SheetSection index="02" caption="VIEWING ANALYSIS" title="تحليل المشاهدة" className="qlt-sec">
            <ListSkeleton rows={3} />
          </SheetSection>
        </div>
        </div>
      </div>
    );
  }
  if (e.isError || !e.data) {
    return (
      <div className="page">
        <div className="hr-scope">
        {pageHeader}
        {/* r299 (E item 9): the sector's ONE page-level error grammar —
            bare ErrorState with a specific message, under the header. */}
        <ErrorState message="تعذّر تحميل مؤشرات الانخراط" error={e.error} onRetry={() => void e.refetch()} />
        </div>
      </div>
    );
  }
  const d = e.data;
  // Empty weeklyActive (backend edge) must read as an honest dash,
  // never as NaN (audit 0-e P2-39).
  const weeklyActive = d?.weeklyActive ?? [];
  const attendance = d?.attendance ?? { presentRate: 0, lateRate: 0, absentRate: 0, total: 0 };
  const { totalEvents: watchRecords, completedLectures: completedWatchRecords } = d.videos;
  // Despite its wire name, completedLectures counts completed WatchEvent
  // rows (one per student and lecture), not distinct lectures.
  const hasWatchRecords = Number.isInteger(watchRecords) && watchRecords > 0;
  const watchTime = qualityWatchTime(d.videos);
  const completedWatchRecordRate = hasWatchRecords ? (completedWatchRecords / watchRecords) * 100 : null;
  const weeklyAvg = weeklyActive.length > 0
    ? Math.round(weeklyActive.reduce((a, b) => a + b, 0) / weeklyActive.length)
    : null;

  return (
    <div className="page">
      <div className="hr-scope">
      {pageHeader}

      {/* R359 final — the KPI band: every numeral derives from the
          /quality/engagement payload; the two drill cells land their
          rosters pre-filtered (the KpiBand's to= cells are listitems —
          the drill contract rides the same navigation, one tap on the
          cell). */}
      <KpiBand className="qlt-engagement-band"
        items={[
          {
            index: '01',
            ...qualityAttendanceKpi(attendance),
          },
          {
            index: '02',
            caption: 'WATCH TIME',
            label: 'نسبة مدة الفيديو المُشاهَدة',
            value: watchTime !== null ? Math.round(watchTime) : '—',
            unit: watchTime !== null ? '٪' : undefined,
            empty: watchTime === null,
            delta: hasWatchRecords
              ? countAr(completedWatchRecords, ['سجلّ مشاهدة مكتمل', 'سجلّا مشاهدة مكتملان', 'سجلات مشاهدة مكتملة', 'سجلّ مشاهدة مكتمل'])
              : watchRecords === 0 ? 'لا سجلات مشاهدة' : 'عدد سجلات المشاهدة غير متاح',
            to: '/quality/courses?metric=completion',
          },
          {
            index: '03',
            caption: 'ENROLLMENT RECORDS',
            label: ENROLLMENT_RECORD_COUNT,
            value: formatNum(d.enrollments),
          },
          {
            index: '04',
            caption: 'STUDENTS',
            label: words.provider ? 'عدد المتدرّبين' : STUDENT_COUNT,
            value: formatNum(d.totalStudents),
          },
          {
            index: '05',
            caption: 'WEEKLY AVG',
            label: 'متوسط النشاط الأسبوعي',
            value: weeklyAvg ?? '—',
            empty: weeklyAvg === null,
            delta: weeklyAvg === null ? 'لا قياسات' : words.provider ? `متدرّب/يوم · ${weeklyActivityStatus(d)}` : `طالب/يوم · ${weeklyActivityStatus(d)}`,
          },
        ]}
      />

      {/* 5-A8 §6 step 6 (rhythm): the charts row is the page's breathing
          section after the tight KPI band. R359 (A3): the row becomes
          the LATERAL SPLIT (7:5 with the full-height hairline) — main
          column = the weekly chart, side rail = the viewing ledger.
          The chart pairs its compact plot with an exact-value table. */}
      <div className="sg-split">
        <SheetSection
          index="01"
          caption="WEEKLY ACTIVITY"
          title="النشاط الأسبوعي"
          className="qlt-sec"
          aside={weeklyAvg !== null ? <span className="text-sm text-muted">{weeklyActivityStatus(d)}</span> : undefined}
        >
          <WeeklyActivity engagement={d} />
        </SheetSection>

        <SheetSection index="02" caption="VIEWING ANALYSIS" title="تحليل المشاهدة" className="qlt-sec">
          {/* 4C-b: the payload-derived bars as a calm ledger list. */}
          <div className="qlt-progress-list">
            <ProgressBar value={watchTime} label="نسبة مدة الفيديو المُشاهَدة" color="var(--accent)" />
            <ProgressBar value={completedWatchRecordRate} label="نسبة سجلات المشاهدة المكتملة" color="var(--success)" />
            <QualityRateRow value={attendance.total > 0 ? attendance.absentRate : null} label="نسبة الغياب" color="var(--danger)" emptyHint={NO_ATTENDANCE_RECORDS} />
          </div>
        </SheetSection>
      </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Curriculum Review — completion heatmap
   ════════════════════════════════════════════════════════════════ */

type CurriculumDepartment = FacultyTree['departments'][number];
type CurriculumCourse = CurriculumDepartment['courses'][number];
type CurriculumLevel = 'strong' | 'weak' | 'poor';

// Match the bounded department slice in GET /quality/curriculum. Older
// responses below the cap are complete; at the cap the total is unknown.
const CURRICULUM_DEPARTMENT_LIMIT = 25;
const CURRICULUM_TOTAL_UNKNOWN = 'الإجمالي غير متاح';
type CurriculumCoverage = { shown: number; total: number | null };

function departmentCoverage(department: CurriculumDepartment): CurriculumCoverage {
  const shown = department.courses.length;
  const count = department._count?.courses;
  const total = typeof count === 'number' && Number.isSafeInteger(count) && count >= shown
    ? count : shown < CURRICULUM_DEPARTMENT_LIMIT && count === undefined ? shown : null;
  return { shown, total };
}

function sumCurriculumCoverage(items: CurriculumCoverage[]): CurriculumCoverage {
  return items.reduce<CurriculumCoverage>((sum, item) => ({
    shown: sum.shown + item.shown,
    total: sum.total === null || item.total === null ? null : sum.total + item.total,
  }), { shown: 0, total: 0 });
}

function curriculumCoverageNote({ shown, total }: CurriculumCoverage): string | undefined {
  if (total === null) return `المعروض: ${formatNum(shown)} · ${CURRICULUM_TOTAL_UNKNOWN}`;
  return total > shown ? `يُعرض ${formatNum(shown)} من ${formatNum(total)}` : undefined;
}

function curriculumCourseCount(coverage: CurriculumCoverage, provider: boolean): string {
  return curriculumCoverageNote(coverage)
    ?? countAr(coverage.shown, provider ? ['دورة واحدة', 'دورتان', 'دورات', 'دورة'] : ['مقرّر واحد', 'مقرّران', 'مقرّرات', 'مقرّراً']);
}

/** Content-completion score per course (lectures/materials/concepts). */
function courseCompletion(co: CurriculumCourse): number {
  const lectures = co.offerings.reduce((s, o) => s + o._count.lectures, 0);
  const materials = co.offerings.reduce((s, o) => s + o._count.materials, 0);
  return Math.min(100, lectures * 18 + materials * 5 + co._count.concepts * 4);
}
function completionLevel(pct: number): CurriculumLevel {
  if (pct >= 70) return 'strong';
  if (pct >= 40) return 'weak';
  return 'poor';
}
const LEVEL_LABEL: Record<CurriculumLevel | 'all', string> = {
  all: 'الكل',
  strong: 'مكتمل',
  weak: 'جزئي',
  poor: 'متأخر',
};
const LEVEL_LEGEND: Record<CurriculumLevel, string> = {
  strong: 'مكتمل. 70% فأكثر',
  weak: 'جزئي. 40 إلى 69%',
  poor: 'متأخر. أقلّ من 40%',
};

export function QualityCurriculumPage() {
  const words = useTenantWords();
  const c = useCurriculum();
  // Level highlight — declared BEFORE the early returns so the hook order
  // is stable across the pending → data transition.
  const [level, setLevel] = useState<CurriculumLevel | 'all'>('all');
  // Page chrome stays up in every state (audit 0-e P2-39).
  const pageHeader = (
    /* R341 t06: migrated onto the shared patterns PageHeader — the
       sector brow rides the eyebrow slot, [06] the index register
       (05 stays the moderation board's own cover numeral, D7b's
       seat — kept in the comment register, the numeral itself never
       rendered here). */
    <PageHeader icon={ListChecks}
      eyebrow="قطاع ضمان الجودة"
      title="مراجعة المناهج"
      /* r351 A2 (Q3): header description retired — the tree explains itself. */
      /* R341 D10: the header CTA pair (navigation-only, the D8 grammar). */
      actions={(
        <>
          <ReadOnlyBadge />
          <Link to="/quality/courses" className="btn accent sm">{words.provider ? 'جودة الدورات' : 'جودة المقرّرات'}</Link>
          <Link to="/quality/exam-moderation" className="btn ghost sm">مراجعة الاختبارات</Link>
        </>
      )}
    />
  );
  if (c.isPending) {
    return (
      <div className="page">
        <div className="hr-scope">
        {pageHeader}
        {/* r365 (loading mirror §3/§6-4): the pending board opens with
         * the band mirror — the resolved page opens with the four-cell
         * KPI band, so the generic CardSkeleton (a retired card
         * register) flashed the wrong anatomy at the handoff. */}
        <StatStripSkeleton cells={4} />
        {/* The pending mirror keeps the resolved tree's frame. */}
        <SheetSection index="02" caption="CURRICULUM TREE" title="شجرة المناهج" className="qlt-sec">
          {/* 5-C3 (A9 P2-5): the placeholder carries the primitives-family
              busy semantics (bars stay aria-hidden). 4C-b: the bars are
              row-shaped now — the resolved surface is a course-row list,
              so the handoff moves nothing. */}
          <div className="qlt-course-rows" aria-busy="true" aria-live="polite">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} width="100%" height={56} />
            ))}
          </div>
        </SheetSection>
        </div>
      </div>
    );
  }
  if (c.isError || !c.data) {
    return (
      <div className="page">
        <div className="hr-scope">
        {pageHeader}
        {/* r299 (E item 9): the sector's ONE page-level error grammar —
            bare ErrorState with a specific message, under the header. */}
        <ErrorState message="تعذّر تحميل شجرة المناهج" error={c.error} onRetry={() => void c.refetch()} />
        </div>
      </div>
    );
  }

  const faculties = c.data.map((faculty) => ({
    faculty,
    coverage: sumCurriculumCoverage(faculty.departments.map(departmentCoverage)),
  }));
  const catalogue = sumCurriculumCoverage(faculties.map(({ coverage }) => coverage));
  const coverageNote = curriculumCoverageNote(catalogue);
  const partialCatalogue = coverageNote !== undefined;
  const levelHint = (key: CurriculumLevel) => partialCatalogue ? 'ضمن المعروض' : LEVEL_LEGEND[key];

  // Levels describe the displayed rows, never unreturned courses.
  const levelCounts: Record<CurriculumLevel, number> = { strong: 0, weak: 0, poor: 0 };
  for (const f of c.data) {
    for (const d of f.departments) {
      for (const co of d.courses) levelCounts[completionLevel(courseCompletion(co))] += 1;
    }
  }
  const shown = catalogue.shown;

  return (
    <div className="page qlt-curriculum">
      <div className="hr-scope">
      {pageHeader}

      {/* R359 final — the KPI band: the tree's own real per-level
          counts (the same numbers the pills below carry — the band is
          the at-a-glance register, the pills highlight a level). */}
      <KpiBand
        items={[
          {
            index: '01', caption: 'COURSES', label: catalogue.total === null ? words.provider ? 'الدورات المعروضة' : 'المقرّرات المعروضة' : words.provider ? 'إجمالي الدورات' : 'إجمالي المقرّرات',
            value: catalogue.total ?? shown, delta: catalogue.total === null ? CURRICULUM_TOTAL_UNKNOWN : coverageNote,
          },
          { index: '02', caption: 'COMPLETE', label: words.provider ? 'دورات مكتملة المحتوى' : 'مقرّرات مكتملة المحتوى', value: levelCounts.strong, delta: levelHint('strong') },
          { index: '03', caption: 'PARTIAL', label: words.provider ? 'دورات جزئيّة' : 'مقرّرات جزئيّة', value: levelCounts.weak, delta: levelHint('weak') },
          { index: '04', caption: 'BEHIND', label: words.provider ? 'دورات متأخّرة' : 'مقرّرات متأخّرة', value: levelCounts.poor, deltaTone: levelCounts.poor > 0 ? 'warning' : undefined, delta: levelHint('poor') },
        ]}
      />

      {/* The whole tree stays readable so staff can compare completion
          levels in context. A pressed pill highlights just its matches. */}
      <SheetSection index="01" caption="COMPLETION LEVELS" title="مستويات اكتمال المحتوى" className="qlt-sec">
        <div className="filter-pill-row hr-toolbar" role="group" aria-label={words.provider ? 'تمييز الدورات بحسب اكتمال المحتوى' : 'تمييز المقرّرات بحسب اكتمال المحتوى'}>
          <button
            type="button"
            className="filter-pill"
            aria-pressed={level === 'all'}
            onClick={() => setLevel('all')}
          >
            {LEVEL_LABEL.all}
            <span className="filter-pill-count">{shown}</span>
          </button>
          {(['strong', 'weak', 'poor'] as const).map((key) => (
            <button
              key={key}
              type="button"
              className="filter-pill"
              aria-pressed={level === key}
              onClick={() => setLevel(key)}
              disabled={levelCounts[key] === 0}
            >
              {LEVEL_LABEL[key]}
              <span className="filter-pill-count">{levelCounts[key]}</span>
            </button>
          ))}
        </div>
        <p className="qlt-curriculum-status text-sm text-muted" role="status">
          {level === 'all'
            ? (partialCatalogue ? words.provider ? 'اختر مستوىً لتمييزه ضمن الدورات المعروضة.' : 'اختر مستوىً لتمييزه ضمن المقرّرات المعروضة.' : words.provider ? 'اختر مستوىً لتمييز دوراته مع إبقاء الشجرة كاملة.' : 'اختر مستوىً لتمييز مقرّراته مع إبقاء الشجرة كاملة.')
            : words.provider ? `الدورات المميّزة: ${formatNum(levelCounts[level])} من ${formatNum(shown)}. ${partialCatalogue ? 'تبقى كلّ الدورات المعروضة ظاهرة.' : 'تبقى كلّ الدورات ظاهرة.'}` : `المقرّرات المميّزة: ${formatNum(levelCounts[level])} من ${formatNum(shown)}. ${partialCatalogue ? 'تبقى كلّ المقرّرات المعروضة ظاهرة.' : 'تبقى كلّ المقرّرات ظاهرة.'}`}
        </p>
        <div className="heat-legend">
          {(['strong', 'weak', 'poor'] as const).map((key) => (
            <span key={key} className="heat-legend-key">
              <span className={`heat-legend-dot ${key === 'strong' ? 'lvl-strong' : key === 'weak' ? 'lvl-weak' : 'lvl-poor'}`} />
              {LEVEL_LEGEND[key]}
            </span>
          ))}
        </div>
      </SheetSection>

      {/* R359 (A3): the whole tree rides ONE framed section — faculties
          are tree siblings (map-derived rows), so per-faculty [nn]
          indices would violate the honesty law; each faculty heads its
          own rung inside the frame with its counted subtitle. */}
      <SheetSection index="02" caption="CURRICULUM TREE" title="شجرة المناهج" className="qlt-sec">
      <div className="flex-col gap-4">
        {faculties.map(({ faculty: f, coverage }) => (
          <section key={f.id} aria-label={f.name}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap', marginBlockEnd: 'var(--sp-2)' }}>
              <h3 className="section-title" style={{ margin: 0 }}>{f.name}</h3>
              <span className="text-xs text-muted">
                {countAr(f.departments.length, ['قسم واحد', 'قسمان', 'أقسام', 'قسماً'])} · {curriculumCourseCount(coverage, words.provider)}
              </span>
            </div>
            <div className="flex-col gap-4">
              {f.departments.map((d) => {
                const deptCoverage = departmentCoverage(d);
                const completions = d.courses.map((co) => courseCompletion(co));
                const deptAvg = completions.length > 0
                  ? Math.round(completions.reduce((s, v) => s + v, 0) / completions.length)
                  : null;
                return (
                  <div key={d.id}>
                    <div className="section-title">{d.name}</div>
                    {!d.courses.length ? (
                      <div className="qlt-empty-note ulara-break">{words.provider ? 'لا دورات' : 'لا مقرّرات'}</div>
                    ) : (
                      <>
                        <div className="q-dept-stat">
                          <span>{curriculumCourseCount(deptCoverage, words.provider)}</span>
                          <span>{deptCoverage.total === deptCoverage.shown ? 'متوسط الاكتمال' : 'متوسط اكتمال المعروض'} <bdi>{formatPctValue(deptAvg, 0)}</bdi></span>
                        </div>
                        {/* 4C-b: the heatmap retires for oversight ROWS —
                            identity leading (name + mono code), the honest
                            content detail as visible text (was a title-only
                            tooltip), mono tabular percentage + level chip
                            trailing, and a thin completion rail under each
                            row. Matches get a quiet surface, never dimmed text. R305
                            the reference (§D): the row wears the §0 severity edge
                            (poor→overdue danger, weak→soon warning, strong
                            rides transparent) and the level chip rides
                            the .hr-chip lexicon. */}
                        <div className="qlt-course-rows">
                          {d.courses.map((co) => {
                            const completion = courseCompletion(co);
                            const lvl = completionLevel(completion);
                            const lectures = co.offerings.reduce((s, o) => s + o._count.lectures, 0);
                            const materials = co.offerings.reduce((s, o) => s + o._count.materials, 0);
                            return (
                              <div
                                key={co.id}
                                className="qlt-course-row hr-edge"
                                data-match={level === lvl ? 'true' : undefined}
                                data-severity={lvl === 'poor' ? 'overdue' : lvl === 'weak' ? 'soon' : undefined}
                              >
                                <div className="qlt-course-main">
                                  <div className="qlt-course-title ulara-lc-2 ulara-break">
                                    {co.name}
                                    <bdi className="qlt-course-code ulara-break">{co.code}</bdi>
                                  </div>
                                  <div className="qlt-course-meta ulara-break">
                                    {countAr(lectures, ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة'])}
                                    {' · '}
                                    {countAr(materials, ['ملف واحد', 'ملفان', 'ملفات', 'ملفاً'])}
                                    {' · '}
                                    {countAr(co._count.concepts, ['مفهوم واحد', 'مفهومان', 'مفاهيم', 'مفهوماً'])}
                                  </div>
                                </div>
                                <div className="qlt-course-side">
                                  <span className="qlt-course-pct ulara-break"><bdi>{formatPctValue(completion)}</bdi></span>
                                  <span className="hr-chip" data-tone={lvl === 'strong' ? 'ok' : lvl === 'weak' ? 'warn' : 'danger'}>
                                    {LEVEL_LABEL[lvl]}
                                  </span>
                                </div>
                                <ProgressBar
                                  value={completion}
                                  showValue={false}
                                  ariaLabel={`اكتمال ${co.name}`}
                                  color={lvl === 'strong' ? 'var(--success)' : lvl === 'weak' ? 'var(--warning)' : 'var(--danger)'}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      </SheetSection>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Reports — honest landing for institutional dashboards
   ════════════════════════════════════════════════════════════════ */
/** The reports directory — one link-row list (5-B4 rhythm pass: the old
 *  grid of four identical link-cards was the audit's "identical-grid
 *  read"; the .alert row family gives each entry a full-width target).
 *  r351 A2 (Q3): the one-line descs retired — each target board's own
 *  header explains it; the row title is the link's whole copy. */
const QUALITY_DASHBOARDS: Array<{
  to: string;
  icon: LucideIcon;
  title: string;
}> = [
  {
    to: '/quality/courses',
    icon: BookOpen,
    title: 'جودة المقرّرات',
  },
  {
    to: '/quality/professors',
    icon: School,
    title: 'تقييم الأساتذة',
  },
  {
    to: '/quality/engagement',
    icon: Activity,
    title: 'الانخراط والحضور',
  },
  {
    to: '/quality/curriculum',
    icon: ListChecks,
    title: 'مراجعة المناهج',
  },
];

export function QualityReportsPage() {
  const words = useTenantWords();
  return (
    <div className="page">
      <div className="hr-scope">
      {/* R341 t06: migrated onto the shared patterns PageHeader — the
          sector brow rides the eyebrow slot, [07] the index register. */}
      <PageHeader icon={FileText}
        eyebrow="قطاع ضمان الجودة"
        title="تقارير الجودة"
        /* r351 A2 (Q3): header description retired — the link rows name
         * the boards. */
        /* R341 D10: the header CTA pair (navigation-only, the D8
           grammar) — the export card below is still pending, so the
           pair points at the live boards it stands in for. */
        actions={(
          <>
            <ReadOnlyBadge />
            <Link to="/quality/dashboard" className="btn accent sm">لوحة الجودة</Link>
            <Link to="/quality/alerts" className="btn ghost sm">تنبيهات الجودة</Link>
          </>
        )}
      />

      {/* 4C-b: the link ledger — full-width ≥44px rows with an icon well,
          title + one-line description and a trailing chevron; hairline
          separators + a quiet hover wash (the former .alert link rows
          retire with their card-in-card boxes). R305 DS (§D): the
          icon wells ride the ember — these rows are the page's primary
          actions. R359 (A3): the ledger sits framed, [01] on the sheet. */}
      <SheetSection index="01" caption="LIVE BOARDS" title="اللوحات الحيّة" className="qlt-sec">
        {/* r351 A2 (Q3): the «أربع لوحات مرتبطة ببعضها» subtitle + the
            per-row descs retired — the row titles are the boards' names. */}
        <div className="qlt-link-rows">
          {QUALITY_DASHBOARDS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="qlt-link-row"
              title={`فتح ${wordFor(item.title, words.provider)}`}
            >
              <span className="qlt-link-row-icon" aria-hidden="true">
                <Icon icon={item.icon} size={16} />
              </span>
              <span className="qlt-link-row-body ulara-break">
                <span className="qlt-link-row-title">{wordFor(item.title, words.provider)}</span>
              </span>
              <Icon icon={ArrowLeft} size={16} className="qlt-link-row-chevron" />
            </Link>
          ))}
        </div>
      </SheetSection>

      <SheetSection index="02" caption="STATIC EXPORTS" title="تصدير تقارير ثابتة (PDF/Excel)" className="qlt-sec">
        {/* R305 DS (§D): the honest pending disclosure rides the §0
            note box (copy unchanged). */}
        <p className="qlt-note hr-note">
          {/* r351 A2 (Q3): trimmed to the honest pending sentence — the
           * live-boards plug retired (they sit directly above). */}
          إصدار التقارير القابلة للتحميل قيد التطوير.
        </p>
      </SheetSection>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Quality Alerts page (full list — hooks/helpers live near the top,
   shared with the dashboard's summary card)
   ════════════════════════════════════════════════════════════════ */

export function QualityAlertsPage() {
  const q = useQualityAlertsPages();
  /* R304: severity is the page's one scan axis — a read-only client-side
   * view control (the .filter-pill grammar the professors roster uses)
   * so the queue answers «ما الحرج الآن؟» without touching the wire.
   * Default = الكل (every pinned row contract stays in view). */
  const [severityFilter, setSeverityFilter] = useState<'all' | QualityAlert['severity']>('all');
  const pages = q.data?.pages ?? [];
  const severityCounts = pages.at(-1)?.data.counts;
  // A refreshed derived queue can overlap an earlier page. Keep one row
  // per alert while preserving the order it first appeared in the list.
  const loadedAlerts = Array.from(new Map(
    pages.flatMap((page) => page.data.alerts.map((alert) => [alert.id, alert] as const)),
  ).values());
  const visibleAlerts = severityFilter === 'all'
    ? loadedAlerts
    : loadedAlerts.filter((alert) => alert.severity === severityFilter);
  // Counts cover the whole computed queue, not just the loaded pages.
  const selectedTotal = severityFilter === 'all' ? undefined : severityCounts?.[severityFilter];
  const hasMoreAtSeverity = selectedTotal !== undefined && selectedTotal > visibleAlerts.length;
  const canLoadMore = q.hasNextPage && (severityFilter === 'all' || hasMoreAtSeverity);

  return (
    <div className="page">
      <div className="hr-scope">
      {/* R341 t06: migrated onto the shared patterns PageHeader — the
          sector brow rides the eyebrow slot, [09] the index register.
          The conditional critical-count chip stays in the actions slot
          (leading, before the read-only cue — the sector's one
          data-driven header signal). */}
      <PageHeader icon={Bell}
        eyebrow="قطاع ضمان الجودة"
        title="تنبيهات الجودة"
        /* r351 A2 (Q3): header description retired — the feed explains
         * itself. */
        actions={(
          <>
            {severityCounts && severityCounts.critical > 0 && (
              /* R305 DS (§D): the critical count rides the chip lexicon. */
              <span className="hr-chip" data-tone="danger">{countAr(severityCounts.critical, ['تنبيه حرج', 'تنبيهان حرجان', 'تنبيهات حرجة', 'تنبيهاً حرجاً'])}</span>
            )}
            <ReadOnlyBadge />
            {/* R341 D10: the header CTA pair (navigation-only, the D8 grammar). */}
            <Link to="/quality/dashboard" className="btn accent sm">لوحة الجودة</Link>
            <Link to="/quality/reports" className="btn ghost sm">تقارير الجودة</Link>
          </>
        )}
      />

      {q.isPending ? (
        /* r148 (AUDIT-2 L8): قائمة تنبيهات (نقطة خطورة + سطران) —
           ListSkeleton مطابق الشكل بدل السبينر الصفحي. The pending
           mirror keeps the resolved queue's frame. */
        <SheetSection index="01" caption="ALERTS QUEUE" title="تنبيهات نشطة" className="qlt-sec">
          <ListSkeleton rows={4} />
        </SheetSection>
      ) : q.isError && !q.isFetchNextPageError ? (
        /* r299 (E item 9): the sector's ONE page-level error grammar —
           bare ErrorState with a specific message, under the header. */
        <ErrorState message="تعذّر تحميل التنبيهات" error={q.error} onRetry={() => q.refetch()} />
      ) : !severityCounts || loadedAlerts.length === 0 ? (
        <SheetSection index="01" caption="ALERTS QUEUE" title="تنبيهات نشطة" className="qlt-sec">
          {/* r299 (E item 4): the shared EmptyState primitive (the
              dashboard alerts card's own convention) — the hand-rolled
              .state div retired; copy unchanged. */}
          <EmptyState
            illustration="empty-notifications"
            icon={CheckCircle2}
            title="لا توجد تنبيهات حالياً"
            /* r351 A2 (Q3): the "all metrics normal" inference retired —
               * the title states the honest fact. */
            description=""
          />
        </SheetSection>
      ) : (
        /* R359 (A3): the queue sits FRAMED — the count chip rides the
         * head rule's aside slot; the severity pills + the alert rows
         * keep their §D anatomy inside. */
        <SheetSection
          index="01"
          caption="ALERTS QUEUE"
          title="تنبيهات نشطة"
          className="qlt-sec"
          aside={severityCounts.total > loadedAlerts.length
            ? (
              <span className="hr-section-count">
                {`${countAr(severityCounts.total, ['تنبيه واحد', 'تنبيهان', 'تنبيهات', 'تنبيهاً'])} · تُعرض أول ${loadedAlerts.length}`}
              </span>
            )
            : undefined}
        >
          {/* R304: the severity filter rail — counts inline so the rail
              answers both «كم؟» and «أيّها؟» in one line. R305 DS
              (§D): .hr-toolbar joins for the one placement grammar; a
              pressed pill reads the ember. */}
          <div className="qlt-alert-filter hr-toolbar" role="group" aria-label="تصفية التنبيهات بحسب الشدّة">
            <button
              type="button"
              className={`filter-pill${severityFilter === 'all' ? ' on' : ''}`}
              aria-pressed={severityFilter === 'all'}
              onClick={() => setSeverityFilter('all')}
            >
              الكل
              <span className="filter-pill-count">{formatNum(loadedAlerts.length)}</span>
            </button>
            {(['critical', 'warning', 'info'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                className={`filter-pill${severityFilter === sev ? ' on' : ''}`}
                aria-pressed={severityFilter === sev}
                onClick={() => setSeverityFilter(sev)}
              >
                {SEVERITY_LABEL[sev]}
                <span className="filter-pill-count">{formatNum(severityCounts?.[sev] ?? 0)}</span>
              </button>
            ))}
          </div>
          {hasMoreAtSeverity ? (
            <p className="qlt-empty-note hr-note ulara-break" role="status">
              {visibleAlerts.length === 0
                ? 'تنبيهات هذه الشدّة ليست ضمن القائمة المعروضة.'
                : `المعروض لهذه الشدّة: ${formatNum(visibleAlerts.length)} من ${formatNum(selectedTotal)}.`}
            </p>
          ) : visibleAlerts.length === 0 ? (
            <p className="qlt-empty-note hr-note ulara-break" role="status">
              {selectedTotal === 0 ? 'لا تنبيهات بهذه الشدّة.' : 'لا تُعرض تنبيهات بهذه الشدّة.'}
            </p>
          ) : null}
          {visibleAlerts.length > 0 && (
            <>
              {/* 4C-b: oversight rows — leading severity edge (2px inline-start:
                  danger / warning / brand tints — r299: the info edge mirrors
                  the brand Badge's copper family, it was --success green while
                  the same row's chip rendered brand), category icon, severity
                  chip + relative time. R305 DS (§D): the edge joins the
                  3px the reference hairline weight and the severity word rides the
                  .hr-chip lexicon (critical→danger, warning→warn, info→info). */}
              <div className="qlt-alert-list">
                {visibleAlerts.map((a) => (
                  <div key={a.id} className={`qlt-alert-row qlt-sev-${a.severity}`}>
                    <span className="qlt-alert-row-icon" aria-hidden="true">
                      <Icon icon={CATEGORY_ICON[a.category]} size={16} />
                    </span>
                    <div className="qlt-alert-row-body">
                      <div className="qlt-alert-row-title ulara-lc-2 ulara-break">{a.title}</div>
                      <div className="qlt-alert-row-desc ulara-lc-3 ulara-break">{a.description}</div>
                      <div className="qlt-alert-row-time ulara-break">{formatRelativeArShort(a.occurredAt)}</div>
                    </div>
                    <span className="hr-chip" data-tone={SEVERITY_CHIP_TONE[a.severity]}>{SEVERITY_LABEL[a.severity]}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {canLoadMore && (
            <div className="flex-col gap-2" style={{ alignItems: 'center', marginTop: 'var(--sp-2)' }}>
              <div className={q.isFetchNextPageError ? 'form-feedback fail' : 'sr-only'} role="status">
                {q.isFetchNextPageError ? 'تعذّر تحميل المزيد من التنبيهات.' : ''}
              </div>
              <button
                type="button"
                className="btn ghost sm"
                aria-disabled={q.isFetching || undefined}
                onClick={() => {
                  if (!q.isFetching) void q.fetchNextPage({ cancelRefetch: false });
                }}
              >
                {q.isFetchingNextPage ? 'جارٍ تحميل المزيد…' : q.isFetchNextPageError ? 'إعادة محاولة تحميل المزيد' : 'عرض المزيد من التنبيهات'}
              </button>
            </div>
          )}
        </SheetSection>
      )}
      </div>
    </div>
  );
}
