import {
  Users, GraduationCap, FileWarning,
  Clock, Radio, AlertTriangle, Settings, RefreshCw, Landmark,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { Card } from '../../components/primitives';
/* r253 (Phase B): the owner dashboard composes the shell patterns —
 * StatLine facts + the TodayList attention rows («يحتاج انتباهك») +
 * RowList recent events. StatStrip/LedgerPanel retire from this page. */
import { PageFrame, PageHeader as PatternsPageHeader, StatLine, TodayList, RowList, RowItem } from '../../components/patterns';
/* R332 W11 — the dashboard grammar bridge (styles/landing/inner.css §W11):
 * the [nn] section-index chips (.w11-idx) the cards below mount — the
 * r319 student sheet's SectionBar register, self-contained because this
 * page never loads that sheet. */
import '../../styles/landing/inner.css';
import '../../styles/owner/dashboard.css';
import '../../styles/owner/operational-evidence.css';

import { useReducedMotion } from '../../components/motion';
import { EmptyState, ErrorState, PageSkeleton, ListSkeleton, CardSkeleton, StripSkeleton, Skeleton } from '../../components/primitives/States';
import { ChartFrame } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { radialOptions, chartColors, useChartThemeKey } from '../../lib/chartTheme';
import { OWNER_SCHEDULED_OR_LIVE_SESSIONS_LABEL, useOwnerStats, useOwnerRealtime, useOwnerAlertsFeed, useOwnerActivity, useOwnerEducation, type OwnerAlertsFeed } from '../../hooks/useOwner';
import { countAr, formatRelativeAr } from '../../lib/format';
import { ROUTES } from '../../lib/routes';
import { alertCountLabel } from '../../components/owner/alertCounts';
import { formatDate, formatNum } from '../../utils/numbers';

ChartJS.register(ArcElement, Tooltip, Legend);

const PLATFORM_OWNER_GROUP_LABEL = 'مالكو المنصّة';

/* countAr + formatRelativeAr live in lib/format.ts (wave 9-a). */

/* formatRelativeAr (counted-plural relative time) is imported from
 * lib/format.ts — identical strings to the former local copy. */

const ACTION_LABEL: Record<string, string> = {
  'user.login': 'تسجيل دخول',
  'auth.login': 'تسجيل دخول',
  'user.logout': 'تسجيل خروج',
  'user.created': 'إنشاء حساب',
  'user.role_changed': 'تغيير صلاحيات',
  'user.status_changed': 'تعديل حالة الحساب',
  'course.created': 'إنشاء مقرّر',
  'course.updated': 'تحديث مقرّر',
  'enrollment.created': 'تسجيل في مقرّر',
  'material.uploaded': 'رفع ملف',
  'material.deleted': 'حذف ملف',
  'paper.published': 'نشر بحث',
  'announcement.created': 'بثّ إعلان',
  'competition.created': 'إنشاء مسابقة',
  // r342 t13: 'sync.run' (مزامنة بيانات الجامعة) retired — the zu-sync
  // audit writer went with the zu-sync system; a historical row falls to
  // the neutral «عملية نظام» fallback below.
  // Real backend audit actions (owner/permissions/teacher routes) —
  // without these the feed shows raw English enums.
  ROLE_CHANGE: 'تغيير صلاحيات مستخدم',
  STATUS_CHANGE: 'تعديل حالة الحساب',
  CAPABILITY_OVERRIDE: 'تجاوز صلاحية',
  USER_SCOPE_CHANGE: 'تعديل نطاق مستخدم',
  TEACHER_POSITION: 'تعيين موقع أستاذ',
  TEACHER_VERIFY: 'توثيق أستاذ',
  // The two enrollment audit actions the backend writes (15-a P1-4) —
  // before 17-a2 these rendered raw English in the events table.
  ENROLLMENT_CREATED: 'تسجيل طالب في مقرّر',
  ENROLLMENT_REMOVED: 'إلغاء تسجيل طالب',
  ALERT_RESOLVED: 'حلّ تنبيه تشغيليّ',
  SETTING_UPDATED: 'تحديث إعداد المنصّة',
  FEATURE_FLAG_TOGGLED: 'تبديل ميزة',
  /* R332 W11 audit P1 (no raw technical strings): the catalog/structure
   * actions the backend writes (catalog/users/routes auditLog.create)
   * had no seat in the map — the events row printed the raw enum.
   * Labels mirror OwnerActivityPage's canonical ACTION_LABEL voice. */
  COURSE_CREATED: 'إنشاء مقرّر',
  COURSE_UPDATED: 'تحديث مقرّر',
  COURSE_DELETED: 'حذف مقرّر',
  DEPARTMENT_CREATED: 'إنشاء قسم',
  FACULTY_CREATED: 'إنشاء كلّيّة',
  OFFERING_CREATED: 'إنشاء شعبة تدريس',
  BULK_IMPORT: 'استيراد جماعي',
  'theme.update': 'تغيير مظهر المنصّة',
  'onboarding.complete': 'إكمال جولة التعريف',
  'milestone.fire': 'تحقيق إنجاز',
};

/* Audit-log resource types as written by the backend (Prisma models).
 * R332 W11: extended to the FULL set the auditLog writers emit
 * (catalog/users/offerings routes) — the dashboard's meta line used to
 * print the raw Prisma model name for anything outside the map. */
const RESOURCE_LABELS: Record<string, string> = {
  User: 'مستخدم',
  TeacherProfile: 'ملف أستاذ',
  UserPermission: 'صلاحية مستخدم',
  OperationalAlert: 'تنبيه تشغيليّ',
  PlatformSetting: 'إعداد منصّة',
  FeatureFlag: 'ميزة',
  Course: 'مقرّر',
  CourseOffering: 'شعبة تدريس',
  Department: 'قسم',
  Faculty: 'كلّيّة',
  Enrollment: 'تسجيل',
  Institution: 'مؤسّسة',
};

/* W11 audit P1 — the UNMAPPED fallback never prints the raw enum/key:
 * the row reads the neutral Arabic noun, and the technical code moves
 * into the title attribute (inspectable, never visible layout text). */
function actionLabel(action: string): ReactNode {
  const label = ACTION_LABEL[action];
  if (label) return label;
  return (
    <span title={action} className="owner-cell-muted ulara-break">عملية نظام</span>
  );
}

function resourceLabel(resourceType: string | null): ReactNode {
  if (!resourceType) return '—';
  const label = RESOURCE_LABELS[resourceType];
  if (label) return label;
  return (
    <span title={resourceType} className="owner-cell-muted ulara-break">سجلّ</span>
  );
}

/* ════════════════════════════════════════════════════════════════
   Action strip (5-D3 — 5-B4's admin «يحتاج انتباهك» pattern)
   ════════════════════════════════════════════════════════════════ */

interface OwnerActionRow {
  key: string;
  tone: 'amber' | 'brand';
  icon: LucideIcon;
  title: string;
  desc: string;
  to: string;
  hint: string;
}

const IDLE_TEACHER_FORMS: [string, string, string, string] = [
  'أستاذ واحد', 'أستاذان', 'أساتذة', 'أستاذاً',
];

/**
 * The owner's "what needs a decision" list — 5-B4's admin-strip
 * pattern, on data the OWNER role actually carries: the open
 * operational alerts the page already fetched (the strip turns the
 * status band's number into an action link) and the education
 * payload's idle-teacher workload bucket. Rows appear only when
 * their count > 0 — a healthy platform sees no strip, not a wall of
 * zeros.
 */
function OwnerActionStrip({ alertFeed }: { alertFeed: OwnerAlertsFeed | undefined }) {
  const education = useOwnerEducation();

  // r172b (loading closure): the strip's own pending state — it used to
  // render null until education answered, mounting LATE above the KPI
  // row and pushing everything below down (217px insertion, the owner
  // console's worst CLS source at 0.183 in the delayed-API lab).
  // StripSkeleton rides the same Card anatomy so the page-skeleton
  // slot, this pending state, and the resolved strip all occupy the
  // same box.
  if (education.isPending) {
    /* r451 — the strip speaks the ONE name its mirror taught (the
     * loading skeleton said «انتباه» while the mirror above promised
     * «يحتاج انتباهك» — same card, two names mid-load). */
    return <StripSkeleton title="يحتاج انتباهك" subtitle="جارٍ التحقق من حالات تحتاج انتباهك…" />;
  }

  const rows: OwnerActionRow[] = [];
  if (alertFeed && (alertFeed.meta?.total ?? alertFeed.data.length) > 0) {
    rows.push({
      key: 'open-alerts',
      tone: alertFeed.meta && alertFeed.meta.critical > 0 ? 'amber' : 'brand',
      icon: AlertTriangle,
      title: 'تنبيهات تشغيليّة',
      desc: alertCountLabel(alertFeed),
      to: '/owner/alerts',
      hint: 'فتح التنبيهات التشغيليّة',
    });
  }
  const idle = education.data?.workloadBuckets?.idle ?? 0;
  if (education.isSuccess && idle > 0) {
    rows.push({
      key: 'idle-teachers',
      tone: 'brand',
      icon: GraduationCap,
      title: 'أساتذة بلا حصص',
      desc: `${countAr(idle, IDLE_TEACHER_FORMS)} بلا مقرّرات مسندة`,
      to: '/owner/education',
      hint: 'فتح لوحة التعليم',
    });
  }

  if (rows.length === 0) return null;
  /* r253: the attention rows ride the patterns TodayList — the urgency
   * dot carries the tone (now = critical, soon = pending, later =
   * watch), replacing the ledger zone/lead-label vocabulary. The
   * pending StripSkeleton above is untouched (same Card anatomy). */
  return (
    <TodayList
      title="يحتاج انتباهك"
      items={rows.map((r) => ({
        id: r.key,
        title: r.title,
        meta: r.desc,
        leading: <Icon icon={r.icon} size={16} />,
        to: r.to,
        urgency: r.tone === 'amber' ? 'now' : r.key === 'idle-teachers' ? 'later' : 'soon',
      }))}
    />
  );
}

/* R305-A8 «ds» scoping: the r305-admin-owner.css sheet styles every
 * rule under the .r305ao page-root marker, and the patterns PageFrame
 * (a read-only shared primitive) renders no className of its own — so
 * the dashboard's root is this one-div frame that carries the marker
 * around the canonical PageFrame. EVERY return branch below (loading
 * mirror, error, the never-crash skeleton guard, and the resolved
 * page) mounts through it, so the scoped sheet reaches all of them. */
function OwnerFrame({ children }: { children: ReactNode }) {
  return (
    <div className="r305ao owner-work-home">
      <PageFrame width="default">{children}</PageFrame>
    </div>
  );
}

function OwnerWorkLinks() {
  return (
    <nav className="owner-work-tools" aria-label="عمليات المنصّة">
        <Link to={ROUTES.ownerRealtime} className="btn primary">
          <Icon icon={Radio} size={16} />
          المراقبة الحيّة
        </Link>
        <Link to={ROUTES.ownerUsers} className="btn ghost">
          <Icon icon={Users} size={16} />
          إدارة المستخدمين
        </Link>
        <Link to={ROUTES.ownerAlerts} className="btn ghost">
          <Icon icon={AlertTriangle} size={16} />
          التنبيهات التشغيليّة
        </Link>
        <Link to={ROUTES.ownerSystem} className="btn ghost">
          <Icon icon={Settings} size={16} />
          المزامنة وإعدادات النظام
        </Link>
    </nav>
  );
}

export function OwnerDashboardPage() {
  const stats = useOwnerStats();
  const realtime = useOwnerRealtime();
  const alertsQuery = useOwnerAlertsFeed();
  const activity = useOwnerActivity({ page: 1, limit: 8 });
  // Remounts the chart canvas when the light/dark theme flips.
  const themeKey = useChartThemeKey();
  // Baking the reduced-motion animation profile into memoized options
  // requires re-building them when the OS flag flips mid-session too.
  const reducedMotion = useReducedMotion();
  const statsData = stats.data;

  // Chart props are memoized (audit 11-f P2-2): the realtime poll
  // re-renders this page every 15 s and react-chartjs-2 re-applies any
  // identity-changed data/options prop with an animated chart.update() —
  // unmemoized objects meant a full relayout on every poll tick.
  // themeKey participates because chartPalette()/radialOptions() resolve
  // CSS custom properties at call time, and the remounted canvas must
  // re-resolve them for the new theme.
  // P-G3b — the segments sort by VALUE DESCENDING: the donut draws and
  // its legend reads in data order (largest first), so the chart's
  // visual order and the legend order can never disagree (the QA
  // donut finding: legend legibility, ordered).
  const segments = useMemo(() => statsData ? ([
    { label: 'طلاب', value: statsData.students },
    { label: 'أساتذة', value: statsData.teachers },
    { label: 'إداريون', value: statsData.admins },
    // Person-group noun — «جودة» alone is the function, not the people
    // (15-j P1-8; matches the aria-label's «فريق جودة» phrasing).
    { label: 'فريق جودة', value: statsData.quality },
    { label: PLATFORM_OWNER_GROUP_LABEL, value: statsData.owners },
  ] as Array<{ label: string; value: number }>).sort((a, b) => b.value - a.value) : [], [statsData]);

  const chartData = useMemo(() => {
    void themeKey;
    const c = chartColors();
    return {
      labels: segments.map((s) => s.label),
      datasets: [{
        data: segments.map((s) => s.value),
        /* R359 (A3 · the one-signal dataviz law): the composition donut
         * rides the royal + neutral register (hero series royal, the
         * rest grey/ink steps) — no categorical rainbow on the sheet. */
        backgroundColor: [c.accent, c.grid, c.strongText, c.surfaceMuted, c.text],
        borderWidth: 0,
        hoverOffset: 6,
      }],
    };
  }, [segments, themeKey]);

  const chartOptions = useMemo(() => {
    void themeKey;
    void reducedMotion;
    return radialOptions({ legend: true });
  }, [themeKey, reducedMotion]);

  // Don't lie with placeholder numbers. Every value on this page comes
  // from a real query. TanStack Query v5 gating: the page is only ready
  // when BOTH core queries have data — the previous
  // `stats.isPending && realtime.isPending` gate let a resolved
  // realtime query fall through to `stats.data!` while stats was still
  // pending → TypeError → blank page (audit 0-e P0-2).
  const loading = stats.isPending || realtime.isPending;
  if (loading) {
    /* r172b (loading closure): a MIRROR skeleton, not the generic
       PageSkeleton. The resolved page leads with the real header
       (h1+subtitle, 96px — the generic bars are 86px), the live-status
       band, OwnerActionStrip, the KPI row, the charts row, then the
       activity + quick-action cards. The generic skeleton had none of
       the band/strip slots (the strip alone inserts 217px late; with
       the band it pushed the KPI row 410px down = the lab's 0.183 CLS).
       Every section renders its shape-matched placeholder — the band
       below is the REAL pending band markup (identical to what the
       resolved page shows while alerts pend), so the pending →
       resolved handoff moves nothing. */
    return (
      <OwnerFrame>
        <PatternsPageHeader
          title="لوحة التحكم الرئيسية"
          icon={Landmark}
          /* R359 (W2-e): the owner console's family eyebrow — the console
           * pages name their owner (مالك المنصّة) above the h1. */
          eyebrow="مالك المنصّة"
        />
        <div className="owner-live-status is-pending" aria-busy="true" aria-live="polite">
          <div className="owner-live-pulse" />
          <span className="status-text ulara-break">جارٍ جلب حالة التنبيهات…</span>
        </div>
        <OwnerWorkLinks />
        <StripSkeleton title="يحتاج انتباهك" subtitle="جارٍ التحقق من حالات تحتاج انتباهك…" />
        {/* r253: the KPI placeholder is the StatLine shape (4 flat
            .pf-stat cells) so the pending → resolved handoff moves
            nothing on the new composition. */}
        <div className="pf-statline" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="pf-stat">
              <Skeleton width={70} height={11} />
              <div style={{ marginBlock: 'var(--sp-1)' }}>
                <Skeleton width={90} height={28} />
              </div>
              <Skeleton width={120} height={11} />
            </div>
          ))}
        </div>
        <div className="grid-2-1 owner-operations-grid">
          <Card title={<>الحالة التشغيليّة</>}>
            <Skeleton width="100%" height={348} rounded="var(--r-lg)" />
          </Card>
          <Card title={<>توزيع المستخدمين</>}>
            <Skeleton width="100%" height={348} rounded="var(--r-lg)" />
          </Card>
        </div>
        <CardSkeleton lines={6} />
        <CardSkeleton lines={3} />
      </OwnerFrame>
    );
  }
  if (stats.isError || realtime.isError) {
    return (
      <OwnerFrame>
        <PatternsPageHeader
          title="لوحة التحكم الرئيسية"
          icon={Landmark}
          eyebrow="مالك المنصّة"
        />
        <ErrorState
          error={stats.error ?? realtime.error}
          onRetry={() => { stats.refetch(); realtime.refetch(); }}
        />
      </OwnerFrame>
    );
  }

  const data = statsData;
  const realtimeData = realtime.data;
  // The gates above guarantee both are defined; this guard keeps the
  // page honest (skeleton, never a crash) if a future refactor breaks
  // that invariant — query data is never non-null-asserted here.
  if (!data || !realtimeData) {
    return <div className="r305ao"><PageSkeleton /></div>;
  }

  // Exact totals live in the envelope, never in the latest-50 list.
  const alertFeed = alertsQuery.data;
  // The heartbeat shows a fresh authoritative alert reading, not overall health.
  const authoritative = alertsQuery.isSuccess && alertFeed?.meta != null;
  const urgent = authoritative && (alertFeed?.meta?.critical ?? 0) > 0;

  const events = activity.data?.data ?? [];
  const lastEventAt = events[0]?.createdAt ?? null;
  /* r437 (bidi): ICU's ar medium date embeds U+200F marks (strong RTL
     chars) — inside the mono isolate they re-order the digit runs even
     after the `bdi.font-mono` LTR base pin (components.css), painting
     «15/03/2026» as «152026/03/». This band's register is Latin (the
     owner numeral ruling), so the marks are stripped before the isolate:
     the pure digit run paints day/month/year in its authored order. */
  const lastActivityLabel = (
    activity.isPending
      ? '…'
      : activity.isError
        ? 'تعذّر الجلب'
        : lastEventAt
          ? formatRelativeAr(lastEventAt)
          : '—'
  ).replace(/[\u200E\u200F\u061C\u2066-\u2069]/g, '');

  const topSegment = segments.reduce((a, b) => (b.value > a.value ? b : a), segments[0] ?? { label: '', value: 0 });
  const chartSummary = data.totalUsers === 0
    ? 'لا مستخدمين مسجَّلين بعد.'
    : `${topSegment.label}`;

  const alertBand = alertsQuery.isError ? (
    <div className="owner-live-status is-degraded" role="alert">
      <div className="owner-live-pulse" />
      <span className="status-text ulara-break">
        {alertFeed ? `تعذّر تحديث التنبيهات. آخر قراءة: ${alertCountLabel(alertFeed)}` : 'تعذّر جلب حالة التنبيهات'}
      </span>
      <div className="owner-live-tools">
        <button type="button" className="btn ghost sm" onClick={() => alertsQuery.refetch()}>
          <Icon icon={RefreshCw} size={16} />
          إعادة المحاولة
        </button>
      </div>
    </div>
  ) : (
    <div className={`owner-live-status${urgent ? ' has-alerts' : authoritative ? '' : ' owner-alert-observation'}${alertsQuery.isPending ? ' is-pending' : ''}`}>
      <div className="owner-live-pulse" />
      <span className="status-text ulara-break">
        {alertsQuery.isPending
          ? 'جارٍ جلب حالة التنبيهات…'
          : alertCountLabel(alertFeed, false)}
      </span>
      {/* P-G3b — the band carries REAL status content, not a lone dot:
          the scheduled-or-live session count (mono, from the realtime query) and the
          last recorded activity — the two facts an owner scanning the
          band actually wants (the QA finding: a near-empty strip). */}
      <span className="owner-live-meta">
        <span className="owner-live-meta-cell">
          {OWNER_SCHEDULED_OR_LIVE_SESSIONS_LABEL} <bdi className="font-mono ulara-break">{formatNum(realtimeData.activeSessions)}</bdi>
        </span>
        <span className="owner-live-meta-cell">
          آخر نشاط <bdi className="font-mono ulara-break">{lastActivityLabel}</bdi>
        </span>
      </span>
    </div>
  );

  return (
    <OwnerFrame>
      <PatternsPageHeader
        title="لوحة التحكم الرئيسية"
        icon={Landmark}
        eyebrow="مالك المنصّة"
        /* R342-10: the [01] nav-order gutter numeral — the OWNER_NAV
         * register's first seat, the only page still missing its header
         * numeral after D11 covered the other twelve (realtime [02] …
         * governance [13]). The card-level w11-idx [01] on توزيع
         * المستخدمين below is a different register (card order) and
         * stays. */
        meta={formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}
      />

      {/* An alert count describes the open queue, not platform health. */}
      {alertBand}

      {/* 5-D3: the attention list rides directly under the status band —
          the dashboard answers "what needs me" before "how big are
          we". r253: it is the patterns TodayList now. */}
      <OwnerWorkLinks />
      <OwnerActionStrip alertFeed={alertsQuery.isSuccess ? alertFeed : undefined} />



      {/* r253 — the four platform facts ride the patterns StatLine. */}
      <StatLine
        items={[
          {
            label: 'إجمالي المستخدمين',
            value: <bdi>{formatNum(data.totalUsers)}</bdi>,
            hint: `${formatNum(data.students)} طالبًا · ${formatNum(data.teachers)} أستاذًا`,
          },
          {
            label: OWNER_SCHEDULED_OR_LIVE_SESSIONS_LABEL,
            value: <bdi>{formatNum(realtimeData.activeSessions)}</bdi>,
          },
          {
            label: 'المقرّرات الدراسية',
            value: <bdi>{formatNum(data.totalCourses)}</bdi>,
            hint: `${formatNum(data.totalOfferings)} شعبة دراسية إجمالًا`,
          },
          {
            label: 'إجمالي التسجيلات',
            value: <bdi>{formatNum(data.totalEnrollments)}</bdi>,
            hint: 'تراكمية',
          },
        ]}
      />

      {/* The health register precedes analytical demographics on narrow screens. */}
      <div className="grid-2-1 owner-operations-grid">
        <Card title={<>الحالة التشغيليّة</>}>
          <div className="owner-health-list">
            {/* r299: the «حالة المنصة» row died — the live-status band
                directly above OWNS alert status (same query, same
                states) and the attention strip owns the action link;
                a third restatement of the same count stacked three
                boxes into ~600px. */}
            <div className="owner-health-row">
              {/* A scheduled session is not live activity. The row below signals live broadcasts. */}
              <div className="owner-health-dot neutral" />
              <span className="owner-health-label">{OWNER_SCHEDULED_OR_LIVE_SESSIONS_LABEL}</span>
              <span className="owner-health-value">
                <bdi>{formatNum(realtimeData.activeSessions)}</bdi>
              </span>
            </div>
            <div className="owner-health-row">
              {/* 22-b (4-A7 P2-1): zero live broadcasts/exams/AI calls
                  means a QUIET campus, not a degraded one — the dot is
                  neutral (the pending/unknown color), amber stays
                  reserved for real thresholds. */}
              <div className={`owner-health-dot ${realtimeData.liveBroadcasts > 0 ? 'green' : 'neutral'}`} />
              <span className="owner-health-label">بثّ مباشر جارٍ</span>
              <span className="owner-health-value">
                <bdi>{formatNum(realtimeData.liveBroadcasts)}</bdi>
              </span>
            </div>
            <div className="owner-health-row">
              <div className={`owner-health-dot ${realtimeData.activeExams > 0 ? 'green' : 'neutral'}`} />
              <span className="owner-health-label">اختبارات جارية</span>
              <span className="owner-health-value">
                <bdi>{formatNum(realtimeData.activeExams)}</bdi>
              </span>
            </div>
            <div className="owner-health-row">
              <div className={`owner-health-dot ${realtimeData.aiRequestsPerMin > 0 ? 'green' : 'neutral'}`} />
              <span className="owner-health-label">طلبات AI / دقيقة</span>
              <span className="owner-health-value">
                <bdi>{formatNum(realtimeData.aiRequestsPerMin)}</bdi>
              </span>
            </div>
            <div className="owner-health-row">
              <div className={`owner-health-dot ${lastEventAt && !activity.isError ? 'green' : 'neutral'}`} />
              <span className="owner-health-label">آخر نشاط مسجَّل</span>
              <span className="owner-health-value ulara-break">{lastActivityLabel}</span>
            </div>
            <div className="owner-health-row">
              {/* 6A10-4: an empty 7-day log is the absence of signal, not
                  a health verdict — zero recorded events can equally
                  mean "nothing happened" or "the logger isn't
                  writing"; green only when events actually exist, the
                  same > 0 gate the sessions row above now uses. */}
              <div className={`owner-health-dot ${data.recentAuditLogs > 0 ? 'green' : 'neutral'}`} />
              <span className="owner-health-label">سجلّات آخر 7 أيام</span>
              <span className="owner-health-value">
                <bdi>{formatNum(data.recentAuditLogs)}</bdi>
              </span>
            </div>
          </div>
        </Card>
        <Card title={<>توزيع المستخدمين</>}>
          <ChartFrame
            className="owner-chart-container"
            ariaLabel={`مخطط دائري يوزّع مستخدمي المنصّة على الأدوار: طلاب وأساتذة وإداريّون وفريق جودة و${PLATFORM_OWNER_GROUP_LABEL}`}
            summary={chartSummary}
            /* r351 A2 (Q3): the sr-only distribution table retired —
               the chart keeps role=img + aria-label + the summary (the
               top-two counts stay in the KPI hint); a data alternative
               was judged duplicative for the budget. */
          >
            <Doughnut key={themeKey} data={chartData} options={chartOptions} />
          </ChartFrame>
        </Card>

      </div>

      {/* Recent Events — real audit log; every state is honest
          (pending = shape-matched skeleton, error = retry — an API
          failure no longer renders as "no events", ruling #14).
          r253: the 4-column table becomes dense RowList rows — one row
          per event (action · actor · resource · relative time), the
          same facts without the grid. */}
      <details className="dash-disclosure">
        <summary>الأحداث الأخيرة</summary>
        <Card title="الأحداث الأخيرة" icon={Clock}>
          {activity.isPending ? (
            <ListSkeleton rows={6} />
          ) : activity.isError ? (
            <ErrorState error={activity.error} onRetry={() => activity.refetch()} />
          ) : events.length === 0 ? (
            <EmptyState illustration="empty-list" title="لا توجد أحداث بعد" description="ستظهر أحدث العمليّات هنا فور حدوثها." icon={FileWarning} />
          ) : (
            <RowList aria-label="الأحداث الأخيرة" density="compact">
              {events.map((ev) => (
                <RowItem
                  key={ev.id}
                  title={actionLabel(ev.action)}
                  meta={(
                    <>
                      {ev.user ? `${ev.user.firstName} ${ev.user.lastName}` : 'النظام'}
                      {ev.resourceType && (
                        <> · {resourceLabel(ev.resourceType)}</>
                      )}
                    </>
                  )}
                  trailing={
                    <span className="owner-cell-muted" title={formatDate(ev.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}>
                      {formatRelativeAr(ev.createdAt)}
                    </span>
                  }
                />
              ))}
            </RowList>
          )}
        </Card>
      </details>

    </OwnerFrame>
  );
}
