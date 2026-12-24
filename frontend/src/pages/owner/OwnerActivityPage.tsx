import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  LogIn, FileText, UserCog, Server, AlertTriangle,
  RefreshCw, ChevronDown, ChevronRight, ChevronLeft, Activity
} from 'lucide-react';
import { Tabs } from '../../components/primitives';
import { ErrorState, EmptyState, Skeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
/* r252 (Phase B): the audit log composes the shell patterns — PageFrame
 * rhythm, patterns PageHeader, the StatLine facts, and FilterBar as the
 * sticky filter rail above the timeline (the mission's "filterable
 * timeline of rows", not a raw table). */
import { PageFrame, PageHeader as PatternsPageHeader, FilterBar } from '../../components/patterns';
/* R359 (W2-e): the audit log speaks the sheet grammar — the KpiBand
 * facts + the framed AUDIT LOG section (the Card died; the timeline
 * rows ARE the body). */
import { KpiBand, SheetSection } from '../../components/patterns';
import { useOwnerActivity } from '../../hooks/useOwner';
import { formatRelativeAr } from '../../lib/format';
import type { LucideIcon } from 'lucide-react';
import { formatDate, formatNum } from '../../utils/numbers';
/* r299: the windowed pageList helper — same barrel chunk (OwnerPages),
 * so the import is chunk-neutral; the footer joins the .table-pagination
 * grammar every paginated owner surface already rides (users), killing
 * the prev/next-only .owner-activity-footer (linear clicking through
 * a 50-row audit log). */
import { pageList } from './OwnerUsersPage';

type EventType = 'all' | 'login' | 'content' | 'roles' | 'system';

const PAGE_SIZE = 50;

const TYPE_CONFIG: Record<'login' | 'content' | 'roles' | 'system' | 'error', { icon: LucideIcon; colorClass: string; label: string }> = {
  login:   { icon: LogIn, colorClass: 'green', label: 'تسجيل دخول' },
  content: { icon: FileText, colorClass: 'blue', label: 'محتوى' },
  roles:   { icon: UserCog, colorClass: 'purple', label: 'أدوار' },
  system:  { icon: Server, colorClass: 'amber', label: 'نظام' },
  error:   { icon: AlertTriangle, colorClass: 'red', label: 'خطأ' },
};

/**
 * Map an audit-log action to a category + Arabic action label.
 * Falls back to 'system' for anything unrecognized so we never lose events.
 */
function classifyAction(action: string): { category: keyof typeof TYPE_CONFIG; label: string } {
  if (action.startsWith('user.login') || action.startsWith('auth.login')) return { category: 'login', label: 'تسجيل دخول' };
  if (action.includes('login.failed')) return { category: 'error', label: 'محاولة دخول فاشلة' };
  if (action.startsWith('user.logout')) return { category: 'login', label: 'تسجيل خروج' };
  if (action.startsWith('user.role') || action.startsWith('user.status') || action.startsWith('roles.')) return { category: 'roles', label: 'تعديل صلاحيات' };
  if (action.startsWith('user.created')) return { category: 'roles', label: 'إنشاء حساب' };
  // Real backend audit actions (owner/permissions/teacher routes) —
  // uppercase enums, mapped so they never render raw in the feed.
  if (
    action.startsWith('ROLE_') || action.startsWith('STATUS_') ||
    action.startsWith('CAPABILITY_') || action.startsWith('USER_SCOPE') ||
    action.startsWith('TEACHER_')
  ) return { category: 'roles', label: 'تعديل صلاحيات' };
  // Enrollment audit actions the backend actually writes (15-a P1-4:
  // without the branch these fell through to the raw-English fallback).
  if (action.startsWith('ENROLLMENT_')) return { category: 'content', label: 'تسجيل في مقرّر' };
  // Catalogue writes emit uppercase audit actions. Match the three live
  // writers explicitly so unknown actions keep their existing fallback.
  switch (action) {
    case 'COURSE_CREATED': return { category: 'content', label: 'إنشاء مقرّر' };
    case 'COURSE_UPDATED': return { category: 'content', label: 'تحديث مقرّر' };
    case 'COURSE_DELETED': return { category: 'content', label: 'حذف مقرّر' };
  }
  if (action.startsWith('material.') || action.startsWith('course.') || action.startsWith('paper.') || action.startsWith('announcement.') || action.startsWith('competition.')) {
    return { category: 'content', label: 'تعديل محتوى' };
  }
  if (action.startsWith('sync.') || action.startsWith('system.') || action.startsWith('ALERT_') ||
    action.startsWith('SETTING_') || action.startsWith('FEATURE_FLAG') ||
    action.startsWith('theme.') || action.startsWith('onboarding.') || action.startsWith('milestone.')) {
    return { category: 'system', label: 'تشغيل نظام' };
  }
  if (action.includes('error') || action.includes('failed')) return { category: 'error', label: 'خطأ' };
  return { category: 'system', label: action };
}

const ACTION_LABEL: Record<string, string> = {
  'user.login': 'تسجيل دخول ناجح',
  'auth.login': 'تسجيل دخول ناجح',
  'user.logout': 'تسجيل خروج',
  'user.created': 'إنشاء حساب',
  'user.role_changed': 'تغيير صلاحيات مستخدم',
  'user.status_changed': 'تعديل حالة الحساب',
  'course.created': 'إنشاء مقرّر',
  'course.updated': 'تحديث مقرّر',
  'enrollment.created': 'تسجيل في مقرّر',
  'material.uploaded': 'رفع ملف',
  'material.deleted': 'حذف ملف',
  'paper.published': 'نشر بحث',
  'announcement.created': 'بثّ إعلان',
  'competition.created': 'إنشاء مسابقة',
  // r342 t13: 'sync.run' (تشغيل المزامنة) retired — the zu-sync audit
  // writer went with the zu-sync system; a historical row falls to the
  // neutral «تشغيل نظام» fallback via classifyAction's 'sync.' branch.
  ROLE_CHANGE: 'تغيير صلاحيات مستخدم',
  STATUS_CHANGE: 'تعديل حالة الحساب',
  CAPABILITY_OVERRIDE: 'تجاوز صلاحية',
  USER_SCOPE_CHANGE: 'تعديل نطاق مستخدم',
  TEACHER_POSITION: 'تعيين موقع أستاذ',
  TEACHER_VERIFY: 'توثيق أستاذ',
  // The two enrollment audit actions the backend writes (15-a P1-4) —
  // before 17-a2 these rendered raw English in the timeline.
  ENROLLMENT_CREATED: 'تسجيل طالب في مقرّر',
  ENROLLMENT_REMOVED: 'إلغاء تسجيل طالب',
  ALERT_RESOLVED: 'حلّ تنبيه تشغيليّ',
  SETTING_UPDATED: 'تحديث إعداد المنصّة',
  FEATURE_FLAG_TOGGLED: 'تبديل ميزة',
  'theme.update': 'تغيير مظهر المنصّة',
  'onboarding.complete': 'إكمال جولة التعريف',
  'milestone.fire': 'تحقيق إنجاز',
};

/** Audit-log resource types as written by the backend (Prisma models). */
const RESOURCE_LABELS: Record<string, string> = {
  User: 'مستخدم',
  TeacherProfile: 'ملف أستاذ',
  UserPermission: 'صلاحية مستخدم',
  OperationalAlert: 'تنبيه تشغيليّ',
  PlatformSetting: 'إعداد منصّة',
  FeatureFlag: 'ميزة',
};

/** Grouped counted plural for the footer's events total — ar-LY grouping
 *  like the OwnerUsersPage/AdminGovernancePages footers (countAr renders
 *  raw digits; a large audit total wants the separators). */
function eventsCountLabel(n: number): string {
  if (n === 0) return 'لا أحداث';
  if (n === 1) return 'حدث واحد';
  if (n === 2) return 'حدثان';
  if (n >= 3 && n <= 10) return `${formatNum(n)} أحداث`;
  return `${formatNum(n)} حدثاً`;
}

/* formatRelativeAr (counted-plural relative time) lives in lib/format.ts
 * (wave 9-a) — identical strings to the former local copy. */

/** Shape-matched skeleton for the activity timeline — the 32px icon
 *  well, the title/meta lines and the trailing time stamp (craft
 *  floor: never a bare spinner where the shape is known). */
function TimelineSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="owner-timeline-skel">
          <Skeleton width={32} height={32} rounded="50%" />
          <div className="owner-timeline-skel-lines">
            <Skeleton width="55%" height={13} />
            <Skeleton width="38%" height={11} />
          </div>
          <Skeleton width={54} height={11} />
        </div>
      ))}
    </div>
  );
}

export function OwnerActivityPage() {
  const [filter, setFilter] = useState<EventType>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const activity = useOwnerActivity({ page, limit: PAGE_SIZE });

  const tabItems: Array<{ value: EventType; label: string }> = [
    { value: 'all', label: 'الكل' },
    { value: 'login', label: 'تسجيل دخول' },
    { value: 'content', label: 'محتوى' },
    { value: 'roles', label: 'أدوار' },
    { value: 'system', label: 'نظام' },
  ];

  const events = activity.data?.data ?? [];

  // Decorate events with classification + readable labels.
  const decorated = events.map((e) => {
    const { category, label: fallback } = classifyAction(e.action);
    return {
      ...e,
      category,
      // 22-b (4-A7 P2-7): an unknown action's raw enum is
      // bidi-isolated — a future Latin enum (e.g. EXPORT_RUN) must
      // never flow un-isolated through the RTL title line. Mirrors
      // the dashboard's actionLabel helper.
      actionLabel: ACTION_LABEL[e.action] ?? (fallback === e.action ? <bdi>{e.action}</bdi> : fallback),
      config: TYPE_CONFIG[category],
    };
  });

  const filtered = filter === 'all'
    ? decorated
    : decorated.filter((e) => e.category === filter || (filter === 'system' && e.category === 'error'));

  // Real KPI counts derived from the loaded page (last 50 events by default).
  const kpi = {
    total: decorated.length,
    logins: decorated.filter((e) => e.category === 'login').length,
    failed: decorated.filter((e) => e.category === 'error').length,
    roles: decorated.filter((e) => e.category === 'roles').length,
  };

  // Honest KPIs (audit 0-e P1-27): the honest-empty band register
  // covers loading AND error — never a confident "0" for data we
  // don't have (R359 W2-e: the KpiBand's empty flag).
  const kpiKnown = activity.isSuccess;
  const kpiUnknown = !kpiKnown;

  return (
    /* r305-A8 «ds»: the scoped sheet keys every rule off the .r305ao
       page-root marker (PageFrame owns rhythm/width and takes no
       className, so the grammar rides a root wrapper). */
    <div className="r305ao owner-activity">
      <PageFrame width="default">
        <PatternsPageHeader icon={Activity}
          title="سجل النشاط والمراقبة"
          eyebrow="مالك المنصّة"
          /* r351 A2 (Q3): header description retired — the timeline is self-evident. */
          breadcrumbs={[{ label: 'لوحة المالك', to: '/owner/dashboard' }, { label: 'سجلّ النشاط' }]}
          /* R341 D11: the [05] nav-order gutter numeral (OWNER_NAV
           * register — the D10 quality precedent). */
          /* D11 (D8/D10 header-CTA precedent): the log's sibling
           * surfaces — the governance metrics that aggregate this feed
           * (primary) + the accounts directory the events name (ghost).
           * Navigation-only; the log itself is read-only. */
          actions={(
            <>
              <Link to="/owner/governance" className="btn accent sm">الحوكمة</Link>
              <Link to="/owner/users" className="btn ghost sm">المستخدمون</Link>
            </>
          )}
        />

        {/* R359 (W2-e) — the KPI band: per-page counts derived from the
            loaded payload; the honest-empty register covers pending +
            error. The failed-operations delta takes the danger ink only
            when failures actually exist. */}
        <KpiBand
          items={[
            {
              index: '01',
              caption: 'EVENTS',
              label: 'إجمالي الأحداث',
              value: activity.data?.meta.total ?? kpi.total,
              empty: kpiUnknown,
            },
            {
              index: '02',
              caption: 'LOGINS',
              label: 'تسجيلات دخول',
              value: kpi.logins,
              empty: kpiUnknown,
              delta: 'ضمن الصفحة الحاليّة',
            },
            {
              index: '03',
              caption: 'FAILED',
              label: 'عمليّات فاشلة',
              value: kpi.failed,
              empty: kpiUnknown,
              delta: kpiKnown ? (kpi.failed === 0 ? 'لا إخفاقات ضمن الصفحة' : 'تحقّق من التفاصيل أدناه') : 'بانتظار البيانات',
              deltaTone: kpiKnown && kpi.failed > 0 ? 'danger' : 'neutral',
            },
            {
              index: '04',
              caption: 'ROLES',
              label: 'تغييرات صلاحيّات',
              value: kpi.roles,
              empty: kpiUnknown,
              delta: 'ضمن الصفحة الحاليّة',
            },
          ]}
        />

        {/* Keep every audit category in sight on phones while the
            existing rail follows the timeline on scroll. */}
        <FilterBar sticky filters={<Tabs wrapOnMobile value={filter} onChange={setFilter} items={tabItems} />} />

        {/* R359 (W2-e) — the framed audit log: the Card died, the
            timeline rows ride the section body and the windowed
            pagination takes the .sg-pad-in inset register (hairline
            divider above it). */}
        <SheetSection index="01" caption="AUDIT LOG" title="سجلّ الأحداث">
          {activity.isPending ? (
            <TimelineSkeleton rows={7} />
          ) : activity.isError ? (
            <ErrorState error={activity.error} onRetry={() => activity.refetch()} />
          ) : filtered.length === 0 ? (
            /* r351 A2 (Q3): empty-state prose retired — the title (+ the
             * all-tab refresh action) suffice. */
            <EmptyState illustration="empty-list"
              title={filter === 'all' ? 'لا توجد أحداث مسجَّلة بعد' : 'لا أحداث في هذا التبويب'}
              description=""
              action={filter === 'all' && (
                <button type="button" className="btn ghost sm" onClick={() => activity.refetch()}>
                  <Icon icon={RefreshCw} size={16} />
                  تحديث السجلّ
                </button>
              )}
            />
          ) : (
            <div className="owner-timeline">
              {filtered.map((event, i) => (
                <div
                  key={event.id}
                  className="owner-timeline-item"
                  style={{ '--owner-row-i': i } as CSSProperties}
                >
                  <div className={`owner-event-icon ${event.config.colorClass}`}>
                    <Icon icon={event.config.icon} size={16} />
                  </div>
                  <div className="owner-timeline-body">
                    <div className="owner-timeline-title ulara-lc-2 ulara-break">{event.actionLabel}</div>
                    <div className="owner-timeline-meta">
                      {event.user ? `${event.user.firstName} ${event.user.lastName}` : 'النظام'}
                      {event.user && (
                        <> &middot; <bdi className="owner-timeline-email ulara-break">{event.user.email}</bdi></>
                      )}
                      {event.resourceType && (
                        <> &middot; {RESOURCE_LABELS[event.resourceType] ?? <bdi className="ulara-break">{event.resourceType}</bdi>}</>
                      )}
                      {/* r251: the affected row's ID finally renders — the
                       * ONE place the timeline uses Plex Mono, per the 1A
                       * rule (mono = IDs/code/metrics only). Bidi-isolated;
                       * full id in the title tooltip for the audit trail. */}
                      {event.resourceId && (
                        <> &middot; <code className="owner-timeline-id font-mono" dir="ltr" title={event.resourceId}>
                          <bdi>{event.resourceId.length > 14 ? `${event.resourceId.slice(0, 14)}…` : event.resourceId}</bdi>
                        </code></>
                      )}
                    </div>
                    {event.metadata !== null && event.metadata !== undefined && (
                      <button
                        type="button"
                        className="owner-detail-toggle"
                        aria-expanded={expanded === event.id}
                        onClick={() => setExpanded(expanded === event.id ? null : event.id)}
                      >
                        <Icon icon={ChevronDown} size={16} className="owner-detail-chevron" />
                        {expanded === event.id ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}
                      </button>
                    )}
                    {expanded === event.id && event.metadata !== null && event.metadata !== undefined && (
                      /* Machine JSON — the LTR mono block owner.css already
                       * ships (var(--font-mono)); braces and quotes stay
                       * legible inside the RTL page. */
                      <div className="owner-meta-preview" dir="ltr">
                        {JSON.stringify(event.metadata, null, 2)}
                      </div>
                    )}
                  </div>
                  <time className="owner-timeline-time" dateTime={event.createdAt}
                    title={formatDate(event.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}>
                    {formatRelativeAr(event.createdAt)}
                  </time>
                </div>
              ))}
            </div>
          )}

          {/* r299: the canonical .table-pagination footer — windowed page
              numbers + aria-current + RTL-correct chevrons, the same
              grammar as the users directory (the hand-rolled prev/next-only
              footer died with its .owner-activity-* classes). */}
          {activity.data && activity.data.meta.totalPages > 1 && (
            <div className="sg-pad-in">
            <div className="table-pagination">
              <span>
                الصفحة {page} من {activity.data.meta.totalPages} · {eventsCountLabel(activity.data.meta.total)}
              </span>
              <div className="table-pagination-actions">
                {/* RTL: "previous" points inline-start-ward = the right
                    chevron (wave 5-a convention). */}
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  aria-label="الصفحة السابقة"
                  title={page <= 1 ? 'لا صفحة قبل هذه' : undefined}
                >
                  <Icon icon={ChevronRight} size={16} aria-hidden />
                  السابق
                </button>
                {pageList(page, activity.data.meta.totalPages).map((item, i) =>
                  item === 'gap' ? (
                    <span key={`gap-${i}`} className="owner-page-gap" aria-hidden>…</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      aria-current={item === page ? 'page' : undefined}
                      aria-label={`الصفحة ${item}`}
                      onClick={() => setPage(item)}
                    >
                      {item}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= activity.data.meta.totalPages}
                  aria-label="الصفحة التالية"
                >
                  التالي
                  <Icon icon={ChevronLeft} size={16} aria-hidden />
                </button>
              </div>
            </div>
            </div>
          )}
        </SheetSection>
      </PageFrame>
    </div>
  );
}
