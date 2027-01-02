/**
 * Teacher Academic Intelligence — replaces the hardcoded teacher pages
 * with real DB-backed data + risk scoring + curriculum AI suggestions.
 *
 *  /teacher/intelligence  →  list of my offerings with KPI summary
 *                            + global risk panel across all offerings
 *  /teacher/intelligence/:offeringId   →   per-course deep dive
 *                            (roster · risk per student · curriculum AI)
 */
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BookOpen, ClipboardList, ChevronRight, ChevronLeft,
  Users, ClipboardCheck, BarChart3, Brain, Lightbulb, ArrowUpRight, Search,
  CheckCircle2, RefreshCw, MessageSquare,
} from 'lucide-react';
import { Badge, UserAvatar, Tabs } from '../../components/primitives';
/* R359 (A3 · W2-c) — the sheet grammar joins the intelligence
 * surfaces: the analytics StatStrip + the flagged-tier ladder re-key
 * onto the KpiBand, the major panels ride framed SheetSections, and
 * the status chips speak the hairline sg-flag register (ink text,
 * tone on the border — never a filled pill). */
import { SheetSection, KpiBand } from '../../components/patterns';
import { DetailSkeleton, ErrorState, EmptyState, ListSkeleton, Skeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { PageGlyph } from '../../components/primitives/PageGlyph';
import { EmojiIcon } from '../../components/EmojiIcon';
import { CurriculumAuthoringPanel } from '../../components/curriculum';
import { useAuthStore } from '../../stores/auth.store';
import {
  useTeacherOfferings, useTeacherStudents, useOfferingAnalytics,
  useTeacherRisks, useCurriculumSuggest,
  type TeacherOffering, type RiskLevel, type TeacherStudentRow,
} from '../../hooks/useResources';
import { countAr } from '../../lib/format';
import { lacksRiskEvidence, observedAttendance, recordedGrade } from './offeringPresentation';
import { useEntityPageTitle } from '../../components/layout/AppShell'; // r183-B6 (A4 P3-4): entity tab title, one call only
import '../../styles/owner.css'; // ConfirmDialog surfaces via curriculum authoring (D11 css split, 12-15)
import '../../styles/training.css'; // shared .track-hero/.filter-pill/.back-link families (D11 css split, 12-15)
import '../../styles/teacher/ds-core.css'; // R305 DS: §0 primitives + §E tax- composition
/* R342-09 — the [nn] section-index register (.w11-idx, inner.css §W11):
 * the same gutter grammar the teacher dashboard's Card titles and the
 * done daily-work pages speak (TeacherPages.tsx:54), so the
 * intelligence surfaces' section heads read on the numeral axis too. */
import '../../styles/landing/inner.css';
import { formatPctValue } from '../../utils/numbers';
import { matchesNormalizedQuery } from '../../lib/search';
import { useTenantWords } from '../../hooks/useTenantWords';

/* The shared risk vocabulary (the dashboard mirrors these exact
 * strings — never reword). The chip tones are the reference §0 status
 * vocabulary: stable=ok · watched=info · at-risk=warn · critical=danger.
 * The severity rail + score ink no longer ride inline styles: the row
 * carries data-severity and §E of r305-teacher-quality.css paints both
 * (.hr-edge rail + -ink numerals) — the 5-D3 contrast decision (WATCH
 * on --chart-6 as a graphic, --gold-ink as text) now lives in the sheet. */
const RISK_SEV: Record<RiskLevel, 'ok' | 'watch' | 'warn' | 'critical'> = {
  OK: 'ok',
  WATCH: 'watch',
  AT_RISK: 'warn',
  CRITICAL: 'critical',
};
/* R359 (A3 · W2-c) — the flat flag tones for the risk vocabulary:
 * stable reads positive ink, watched quiets, critical carries the
 * danger border. AT_RISK stays ink (the row's inline-start severity
 * rail already carries the amber). */
const RISK_FLAG_TONE: Record<RiskLevel, 'positive' | 'quiet' | 'danger' | undefined> = {
  OK: 'positive',
  WATCH: 'quiet',
  AT_RISK: undefined,
  CRITICAL: 'danger',
};
const RISK_LABEL: Record<RiskLevel, string> = {
  OK: 'مستقر',
  WATCH: 'تحت المراقبة',
  AT_RISK: 'في خطر',
  CRITICAL: 'حرج',
};

/* ═══════════════ Catalog (my offerings + global risks) ═══════════════ */
export default function TeacherIntelligencePage() {
  const words = useTenantWords();
  const offerings = useTeacherOfferings();
  const risks = useTeacherRisks();
  /* r425 FS4 — the tier ladder IS the filter: tapping a tier narrows
   * the board to that severity (the detail page's own move, now on
   * the catalog). 'all' is the honest default; the ladder counts
   * stay the same numbers the seats show. */
  const [tierFilter, setTierFilter] = useState<RiskLevel | 'all'>('all');
  /* r425 FS4b — name search over the board (Arabic substring). */
  const [riskQuery, setRiskQuery] = useState('');

  /* The flagged-tier ladder: honest counts of the rows this panel
   * actually holds (the /teacher/risks endpoint skips stable students,
   * so «مستقر» stays out of the ladder rather than reading as a
   * lying zero). Real counts only — never invented. */
  const flaggedCounts = useMemo(() => {
    const rows = risks.data ?? [];
    return {
      WATCH: rows.filter((r) => r.riskLevel === 'WATCH').length,
      AT_RISK: rows.filter((r) => r.riskLevel === 'AT_RISK').length,
      CRITICAL: rows.filter((r) => r.riskLevel === 'CRITICAL').length,
    };
  }, [risks.data]);

  return (
    <div className="hr-scope">
    <div className="page">
      <header className="page-header">
        <PageGlyph icon={Brain} />
        <div className="page-title-block">
          <span className="hr-brow">{words.provider ? 'المدرّب · تحليل لحظي' : 'عضو هيئة التدريس · تحليل لحظي'}</span>
          <h1 className="page-title">الذكاء الأكاديمي</h1>
          <p className="page-subtitle">
            {words.provider ? 'متابعة أداء متدرّبيك من الحضور والدرجات والمتابعة، مع توصيات للتدخّل.' : 'متابعة أداء طلابك من الحضور والدرجات والمتابعة، مع توصيات للتدخّل.'}
          </p>
        </div>
        {/* R342-09 (D8 header-CTA law): the catalog's ONE honest next
         * action on the accent register — the risk panel's suggestions
         * are interventions («تواصل مع الطالب…»), and the messages
         * surface is exactly that channel. Visible at every width (the
         * topbar «اسأل AI» hides ≤920px, so without it the first
         * viewport at 390 carries no primary action at all). */}
        <Link to="/teacher/messages" className="btn accent sm hr-cta">
          <Icon icon={MessageSquare} size={16} /> {' '}{words.provider ? 'تواصل مع المتدرّبين' : 'تواصل مع الطلاب'}
        </Link>
      </header>

      {/* Global at-risk panel — R359 (A3 · W2-c): the [01] RISK BOARD
          frame; the tier ladder rides the KpiBand register below, the
          signal chips speak the hairline sg-flag vocabulary. */}
      <SheetSection
        title={words.provider ? 'متدرّبون يحتاجون متابعة' : 'طلاب يحتاجون متابعة'}
        aside={(
          <>
            {(risks.isPending || (risks.data != null && risks.data.length > 0)) && (
              <span className="sg-label">
                {risks.isPending
                  ? 'جارٍ التحميل…'
                  : countAr(risks.data.length, [words.provider ? 'متدرّب موزّع' : 'طالب موزّع', words.provider ? 'متدرّبان موزّعان' : 'طالبان موزّعان', words.provider ? 'متدرّبون موزّعون' : 'طلاب موزّعون', words.provider ? 'متدرّباً موزّعاً' : 'طالباً موزّعاً'])}
              </span>
            )}
            {/* A6 P3 (22-a): the Latin run is bdi-isolated like every
             * other Latin fragment on teacher surfaces. R359: the AI
             * affordance rides the royal signal flag — the one warm
             * accent on this panel. */}
            <span className="sg-flag" data-tone="signal"><Icon icon={Brain} size={16} /> <bdi>AI</bdi></span>
          </>
        )}
      >
        {risks.isPending ? (
          <ListSkeleton rows={3} />
        ) : risks.isError ? (
          <ErrorState
            message="تعذَّر تحميل قائمة المتابعة"
            error={risks.error}
            onRetry={() => risks.refetch()}
          />
        ) : risks.data.length === 0 ? (
          /* r149 (R3-A1 #6): EmptyState الكنونية بدل اليدوية. */
          <EmptyState
            icon={CheckCircle2}
            title={words.provider ? 'جميع متدرّبيك في وضع جيد' : 'جميع طلابك في وضع جيد'}
            description="لا حاجة لتدخّل عاجل."
          />
        ) : (
          <>
            {risks.data.length > 1 && (
              <div className="risk-search">
                <Icon icon={Search} size={16} aria-hidden />
                <input
                  type="search"
                  className="risk-search-input"
                  placeholder={words.provider ? 'ابحث باسم المتدرّب…' : 'ابحث باسم الطالب…'}
                  aria-label={words.provider ? 'ابحث باسم المتدرّب' : 'ابحث باسم الطالب'}
                  value={riskQuery}
                  onChange={(e) => setRiskQuery(e.target.value)}
                />
              </div>
            )}
            <FlaggedLadder
              counts={flaggedCounts}
              active={tierFilter}
              onSelect={(t) => setTierFilter((cur) => (cur === t ? 'all' : t))}
            />
            <div className="flex-col gap-2">
              {(tierFilter !== 'all' || riskQuery.trim() !== '') &&
              visibleRisks(risks.data, tierFilter, riskQuery).length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title={riskQuery.trim() !== ''
                    ? `لا نتائج لـ «${riskQuery.trim()}»`
                    : words.provider ? `لا متدرّبين في مستوى «${tierFilter !== 'all' ? RISK_LABEL[tierFilter] : ''}»` : `لا طلاب في مستوى «${tierFilter !== 'all' ? RISK_LABEL[tierFilter] : ''}»`}
                  description={words.provider ? 'غيّر مستوى التصفية أو مصطلح البحث لعرض كل المتدرّبين.' : 'غيّر مستوى التصفية أو مصطلح البحث لعرض كل الطلاب.'}
                  action={(
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => { setTierFilter('all'); setRiskQuery(''); }}
                    >
                      عرض الكل
                    </button>
                  )}
                />
              ) : null}
              {visibleRisks(risks.data, tierFilter, riskQuery).map((r) => (
                <div
                  key={r.studentId + r.offeringId}
                  className="risk-row hr-edge"
                  data-severity={RISK_SEV[r.riskLevel]}
                >
                  <UserAvatar initials={r.avatarInitials ?? r.name.slice(0, 2)} color={r.avatarColor ?? undefined} size={38} />
                  <div className="flex-1">
                    <div className="risk-row-name">{r.name}</div>
                    <div className="risk-row-meta">
                      <span><EmojiIcon emoji={r.courseIcon} size={16} /> {r.courseName}</span>
                      {r.signals.map((s) => <span key={s} className="sg-flag" data-tone="warning">{s}</span>)}
                    </div>
                    <div className="risk-row-suggestion">
                      <Icon icon={Lightbulb} size={16} style={{ color: 'var(--gold-ink)' }} /> {r.suggestion}
                    </div>
                  </div>
                  <div className="risk-row-score">
                    <div className="risk-row-pct"><bdi>{formatPctValue(r.riskScore)}</bdi></div>
                    <span className="sg-flag" data-tone={RISK_FLAG_TONE[r.riskLevel]}>{RISK_LABEL[r.riskLevel]}</span>
                    {(r.riskLevel === 'CRITICAL' || r.riskLevel === 'AT_RISK') && (
                      <Link
                        to="/teacher/messages"
                        className="btn ghost sm risk-row-action"
                        aria-label={`تواصل مع ${r.name}`}
                      >
                        <Icon icon={MessageSquare} size={16} /> تواصل
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </SheetSection>

      {/* My offerings — R359: the [02] MY OFFERINGS frame; the Superlist
          row catalog stays (one row per offering, detail one tap away). */}
      <SheetSection
        title={words.provider ? 'دوراتي' : 'مقرّراتي'}
        aside={(
          (offerings.isPending || (offerings.data != null && offerings.data.length > 0)) ? (
            <span className="sg-label">
              {offerings.isPending
                ? 'جارٍ التحميل…'
                : countAr(offerings.data.length, [words.provider ? 'دورة واحدة هذه الدفعة' : 'مقرّر واحد هذا الفصل', words.provider ? 'دورتان هذه الدفعة' : 'مقرّران هذا الفصل', words.provider ? 'دورات هذه الدفعة' : 'مقرّرات هذا الفصل', words.provider ? 'دورة هذه الدفعة' : 'مقرّراً هذا الفصل'])}
            </span>
          ) : undefined
        )}
      >
        {offerings.isPending ? (
          <TrackGridSkeleton />
        ) : offerings.isError ? (
          <ErrorState
            message={words.provider ? 'تعذَّر تحميل دوراتك' : 'تعذَّر تحميل مقرّراتك'}
            error={offerings.error}
            onRetry={() => offerings.refetch()}
          />
        ) : offerings.data.length === 0 ? (
          <EmptyState illustration="empty-courses"
            icon={BookOpen}
            title={words.provider ? 'لم تُسند إليك دورات بعد' : 'لم تُسند إليك مقرّرات بعد'}
            description={words.provider ? 'ستظهر دوراتك هنا فور إسنادها من قِبَل إدارة المركز.' : 'ستظهر مقرّراتك هنا فور إسنادها من قِبَل المسجل العام.'}
          />
        ) : (
          /* r241 (Superlist): the catalog is a LIST — full-width rows with
           * hairline separators and the counts inline, not a uniform
           * card grid. Detail stays attached to the row (one tap). */
          <div className="tq-rows" role="group">
            {offerings.data.map((o) => (
              <OfferingRow key={o.id} offering={o} />
            ))}
          </div>
        )}
      </SheetSection>
    </div>
    </div>
  );
}

/** R359 (A3 · W2-c): the flagged-tier ladder on the KpiBand register —
 * honest counts of what this panel holds (WATCH/AT_RISK/CRITICAL; the
 * endpoint skips stable students, so «مستقر» is deliberately absent
 * rather than a lying zero). r425 FS4: each tier is now a TOGGLE —
 * pressing it narrows the board to that severity (aria-pressed), the
 * same move the detail page's filter pills make. */
export function visibleRisks<T extends { riskLevel: RiskLevel; name: string }>(
  rows: readonly T[],
  tier: RiskLevel | 'all',
  query = '',
): T[] {
  const q = query.trim();
  /* r427 D3 — the name match rides the canonical Arabic search fold
   * (lib/search.ts, the /search/global mirror): alif-hamza variants,
   * ى→ي, ة→ه, tashkeel and the «ال» tolerance all answer — a raw
   * includes() made «أمنة» unfindable as «امنه». */
  return rows.filter(
    (r) => (tier === 'all' || r.riskLevel === tier) && (q === '' || matchesNormalizedQuery(r.name, q)),
  );
}

function FlaggedLadder({ counts, active, onSelect }: {
  counts: { WATCH: number; AT_RISK: number; CRITICAL: number };
  active: RiskLevel | 'all';
  onSelect: (t: RiskLevel) => void;
}) {
  const words = useTenantWords();
  const tiers: Array<{ v: RiskLevel; delta?: string; deltaTone?: 'warning' | 'danger' }> = [
    { v: 'WATCH' },
    { v: 'AT_RISK', delta: counts.AT_RISK > 0 ? 'مراقبة مستمرّة' : undefined, deltaTone: counts.AT_RISK > 0 ? 'warning' : undefined },
    { v: 'CRITICAL', delta: counts.CRITICAL > 0 ? 'تدخّل عاجل' : undefined, deltaTone: counts.CRITICAL > 0 ? 'danger' : undefined },
  ];
  return (
    <div className="tier-ladder" role="group" aria-label={words.provider ? 'تصفية المتدرّبين بمستوى الخطر' : 'تصفية الطلاب بمستوى الخطر'}>
      {tiers.map((t) => (
        <button
          key={t.v}
          type="button"
          className={`tier-seat${active === t.v ? ' on' : ''}`}
          aria-pressed={active === t.v}
          aria-label={words.provider ? `${RISK_LABEL[t.v]}: ${countAr(counts[t.v as 'WATCH' | 'AT_RISK' | 'CRITICAL'], ['متدرّب واحد', 'متدرّبان', 'متدرّبين', 'متدرّباً'])}` : `${RISK_LABEL[t.v]}: ${countAr(counts[t.v as 'WATCH' | 'AT_RISK' | 'CRITICAL'], ['طالب واحد', 'طالبان', 'طلاب', 'طالباً'])}`}
          onClick={() => onSelect(t.v)}
        >
          <span className="tier-seat-num" dir="ltr">{counts[t.v as 'WATCH' | 'AT_RISK' | 'CRITICAL']}</span>
          <span className="tier-seat-label">{RISK_LABEL[t.v]}</span>
          {t.delta && <span className={`tier-seat-delta ${t.deltaTone}`}>{t.delta}</span>}
        </button>
      ))}
    </div>
  );
}

/** Shape-matched skeleton for the row-list catalog (r241: rows, not
 * thumb-card tiles — mirrors the .tq-rows anatomy the data renders). */
function TrackGridSkeleton() {
  return (
    <div className="tq-rows" aria-busy="true" aria-live="polite">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="tq-row" aria-hidden>
          <Skeleton width={44} height={44} rounded="var(--r-lg)" />
          <div className="tq-row-body">
            <Skeleton width="38%" height={10} />
            <Skeleton width="72%" height={16} />
            <Skeleton width="55%" height={10} />
          </div>
          <Skeleton width={12} height={12} />
        </div>
      ))}
    </div>
  );
}

/** r241 (Superlist): one offering = one row — icon well leading, code+
 * term kicker, course name prominent, honest counts inline, trailing
 * chevron. The icon-well tint keys off --tq-accent (patterns.css §11
 * owns the grammar); countAr(0) still names the reality (5-A7). */
function OfferingRow({ offering }: { offering: TeacherOffering }) {
  const words = useTenantWords();
  const accent = offering.course.themeColor ?? 'var(--accent)';
  return (
    <Link
      to={`/teacher/intelligence/${offering.id}`}
      className="tq-row"
      style={{ ['--tq-accent' as never]: accent }}
    >
      <span className="tq-row-icon">
        <EmojiIcon emoji={offering.course.iconEmoji ?? '📚'} size={22} />
      </span>
      <span className="tq-row-body">
        <span className="tq-row-kicker"><bdi>{offering.course.code}</bdi> · {offering.term}</span>
        <span className="tq-row-title">{offering.course.name}</span>
        <span className="tq-row-meta">
          {/* P2-1/P2-4 (5-A7): countAr(0) renders the broken «0 محاضرة» —
              each zero case gets its own honest «لا …» copy. */}
          <span><Icon icon={Users} size={16} /> {offering._count.enrollments === 0 ? words.provider ? 'لا متدرّبين' : 'لا طلاب' : countAr(offering._count.enrollments, [words.provider ? 'متدرّب واحد' : 'طالب واحد', words.provider ? 'متدرّبان' : 'طالبان', words.provider ? 'متدرّبين' : 'طلاب', words.provider ? 'متدرّباً' : 'طالباً'])}</span>
          <span><Icon icon={BookOpen} size={16} /> {offering._count.lectures === 0 ? 'لا محاضرات' : countAr(offering._count.lectures, ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة'])}</span>
          <span><Icon icon={ClipboardCheck} size={16} /> {offering._count.assignments === 0 ? 'لا واجبات' : countAr(offering._count.assignments, ['واجب واحد', 'واجبان', 'واجبات', 'واجباً'])}</span>
          {offering._count.examTemplates > 0 && (
            <span><Icon icon={ClipboardList} size={16} /> {countAr(offering._count.examTemplates, ['اختبار واحد', 'اختباران', 'اختبارات', 'اختباراً'])}</span>
          )}
        </span>
      </span>
      <Icon icon={ChevronLeft} size={16} className="tq-row-chevron" />
    </Link>
  );
}

/** R190 D-2 → r365 loading-closure: the strip's skeleton rides the SAME
 * sg-kpis anatomy the resolved KpiBand renders (index/caption · numeral
 * · label) — the old .stat-strip mirror painted an anatomy the page no
 * longer resolves to, so the data-land swap moved. */
function AnalyticsStripSkeleton() {
  return (
    <div className="sg-kpis" aria-busy="true" aria-live="polite">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="sg-kpi" aria-hidden="true">
          <Skeleton width={64} height={11} />
          <Skeleton width={80} height={34} />
          <Skeleton width={100} height={11} />
        </div>
      ))}
    </div>
  );
}

/* ═══════════════ Per-offering deep dive ═══════════════ */
export function TeacherOfferingDetailPage() {
  const words = useTenantWords();
  const { offeringId } = useParams<{ offeringId: string }>();
  const offerings = useTeacherOfferings();
  const offering = offerings.data?.find((o) => o.id === offeringId);
  // r183-B6 (A4 P3-4): the tab names the OFFERING's course, not the pattern.
  useEntityPageTitle(offering?.course.name ?? null);
  const students = useTeacherStudents(offeringId);
  const analytics = useOfferingAnalytics(offeringId);
  const suggest = useCurriculumSuggest();
  const [tab, setTab] = useState<'students' | 'curriculum' | 'authoring'>('students');
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'all'>('all');

  // Hook-order stability: every hook runs before the pending/error early
  // returns below (the LabsPage crash pattern — never conditionally skip).
  const riskCounts = useMemo(() => {
    const rows = students.data ?? [];
    return {
      all: rows.length,
      OK: rows.filter((s) => s.riskLevel === 'OK' && !lacksRiskEvidence(s)).length,
      WATCH: rows.filter((s) => s.riskLevel === 'WATCH').length,
      AT_RISK: rows.filter((s) => s.riskLevel === 'AT_RISK').length,
      CRITICAL: rows.filter((s) => s.riskLevel === 'CRITICAL').length,
    } as Record<RiskLevel | 'all', number>;
  }, [students.data]);

  // Curriculum authoring is a TEACHER/ADMIN/OWNER capability (the routes
  // under /teacher already exclude students; the API still 403s non-owners
  // — this gate only hides the affordance, e.g. for QUALITY viewers).
  const role = useAuthStore((s) => s.user?.role);
  const canAuthor = role === 'TEACHER' || role === 'ADMIN' || role === 'OWNER';

  // r157 / 6A9 — the intelligence Tabs ride the SHARED Tabs primitive
  // (role=tab + aria-selected + roving tabindex + RTL arrows). Tradeoff,
  // documented: the primitive is label-only, so the per-tab icons the
  // hand-rolled buttons carried are dropped — three short Arabic labels
  // read fine without them, and every other tab strip in the product
  // (research review, library, alerts…) is icon-less the same way.
  const tabItems = useMemo(() => {
    const items: Array<{ value: 'students' | 'curriculum' | 'authoring'; label: string }> = [
      { value: 'students', label: words.provider ? 'المتدرّبون وتقييم المخاطر' : 'الطلاب وتقييم المخاطر' },
      { value: 'curriculum', label: 'مساعد المنهج' },
    ];
    if (canAuthor) items.push({ value: 'authoring', label: 'إدارة المنهج' });
    return items;
  }, [canAuthor, words.provider]);

  // Honest tri-state (audit 0-e P0-5): pending → skeleton, error → retry,
  // resolved-but-unknown id → a real 404 state — never an infinite skeleton.
  if (offerings.isPending) return <div className="hr-scope"><DetailSkeleton /></div>;
  if (offerings.isError) {
    return (
      <div className="hr-scope">
      <div className="page">
        <Link to="/teacher/intelligence" className="back-link">
          <Icon icon={ChevronRight} size={16} />
          {words.provider ? 'العودة إلى كل دوراتي' : 'العودة إلى كل مقرّراتي'}
        </Link>
        <header className="page-header">
          <PageGlyph icon={Brain} />
          <div className="page-title-block">
            <h1 className="page-title">الذكاء الأكاديمي</h1>
          </div>
        </header>
        <ErrorState
          message={words.provider ? 'تعذَّر تحميل بيانات الدورة' : 'تعذَّر تحميل بيانات المقرّر'}
          error={offerings.error}
          onRetry={() => offerings.refetch()}
        />
      </div>
      </div>
    );
  }
  if (!offering) {
    return (
      <div className="hr-scope">
      <div className="page">
        <Link to="/teacher/intelligence" className="back-link">
          <Icon icon={ChevronRight} size={16} />
          {words.provider ? 'العودة إلى كل دوراتي' : 'العودة إلى كل مقرّراتي'}
        </Link>
        <header className="page-header">
          <PageGlyph icon={Brain} />
          <div className="page-title-block">
            <h1 className="page-title">الذكاء الأكاديمي</h1>
          </div>
        </header>
        <EmptyState
          icon={BookOpen}
          title={words.provider ? 'الدورة غير موجودة' : 'المقرّر غير موجود'}
          description="ربما حُذف هذا العرض أو أن الرابط غير صحيح."
        />
      </div>
      </div>
    );
  }
  const accent = offering.course.themeColor ?? 'var(--accent)';
  // Theme-adaptive accent ink for text/icons (wave 3-b pattern — raw accent
  // hexes can fail contrast on the card ground in either theme).
  const accentInk = `color-mix(in srgb, ${accent} 70%, var(--text))`;

  const offeringMetrics = analytics.data;
  const attendance = observedAttendance(offeringMetrics);
  const grade = offeringMetrics ? recordedGrade(offeringMetrics.avgGrade, offeringMetrics) : null;
  const passRate = offeringMetrics ? recordedGrade(offeringMetrics.passRate, offeringMetrics) : null;
  const attendanceEmpty = offeringMetrics?.metricEvidence ? 'لا سجلات حضور' : 'الحضور غير متاح';
  const gradeEmpty = offeringMetrics?.metricEvidence ? 'لا درجات مسجّلة' : 'الدرجات غير متاحة';
  const onSuggest = () => suggest.mutate(offeringId!);

  return (
    <div className="hr-scope">
    <div className="page">
      <Link to="/teacher/intelligence" className="back-link">
        <Icon icon={ChevronRight} size={16} />
        {words.provider ? 'العودة إلى كل دوراتي' : 'العودة إلى كل مقرّراتي'}
      </Link>

      {/* Tinted band painted by .track-hero from --track-accent (training.css
          owns the family) — no inline gradient/stripe (audit 0-e P1-15/16). */}
      <div className="track-hero" style={{ ['--track-accent' as never]: accent }}>
        <div className="track-hero-icon">
          <EmojiIcon emoji={offering.course.iconEmoji ?? '📚'} size={28} />
        </div>
        <div className="track-hero-main">
          {/* R342-09 — the detail-surface classification eyebrow (.hr-eyebrow,
           * ds-core.css §E): a param route resolves no topbar group kicker, so
           * the surface carries its own classification line — which board this
           * drill-down belongs to. A real classification, never decoration. */}
          <p className="hr-eyebrow">{words.provider ? 'الذكاء الأكاديمي · تحليل الدورة' : 'الذكاء الأكاديمي · تحليل المقرّر'}</p>
          <div className="track-hero-cat"><bdi dir="ltr">{offering.course.code}</bdi> · {words.provider ? 'الدفعة' : 'الفصل'} <bdi>{offering.term}</bdi></div>
          <h1 className="track-hero-title">{offering.course.name}</h1>
          <div className="track-hero-meta">
            {/* P2-1 (5-A7): countAr(0) renders the broken «0 طالباً» — the
                zero case names the reality (same copy as OfferingCard). */}
            <Badge>
              <Icon icon={Users} size={16} />{' '}
              {offering._count.enrollments === 0
                ? words.provider ? 'لا متدرّبين' : 'لا طلاب'
                : countAr(offering._count.enrollments, [words.provider ? 'متدرّب واحد' : 'طالب واحد', words.provider ? 'متدرّبان' : 'طالبان', words.provider ? 'متدرّبين' : 'طلاب', words.provider ? 'متدرّباً' : 'طالباً'])}
            </Badge>
            {!words.provider && <Badge>{countAr(offering.course.credits, ['وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة'])}</Badge>}
            {offering.room && <Badge>قاعة {offering.room}</Badge>}
            {/* R342-09 (D8 header-CTA law): the ledger's ONE honest next
             * action on the accent register — the offering's grade entry
             * (the picker pages now take ?offering=, so the drill-down
             * lands on THIS course's ledger, not the default one). Fast
             * navigation between offering, roster and assessment is the
             * surface's job. */}
            <Link
              to={`/teacher/grades?offering=${offering.id}`}
              className="btn accent sm hr-cta"
            >
              <Icon icon={ClipboardCheck} size={16} /> {' '}{words.provider ? 'إدخال درجات الدورة' : 'إدخال درجات المقرّر'}
            </Link>
          </div>
        </div>
      </div>

      {analytics.isPending && <AnalyticsStripSkeleton />}
      {analytics.isError && (
        /* The strip's compact slot keeps its placement — the shared
         * ErrorState replaces the hand-rolled .inline-retry row (the
         * same convention the students/risks sections below use). */
        <ErrorState
          message={words.provider ? 'تعذَّر تحميل مؤشرات الدورة' : 'تعذَّر تحميل مؤشرات المقرّر'}
          error={analytics.error}
          onRetry={() => analytics.refetch()}
        />
      )}
      {offeringMetrics && (
        /* R359 (A3 · W2-c) — the offering's ONE KpiBand: the four
         * analytics facts with real payload numerals; the deltas carry
         * the same threshold verdicts the old strip spoke. */
        <KpiBand
          items={[
            {
              label: 'مسجَّلون',
              value: offeringMetrics.enrolled,
              /* r420a9 — «في المقرّر» dropped (measured 2-line pill @390):
                 the band is this offering's own, the label says so. */
              delta: 'سجلّات الشعبة',
            },
            {
              label: 'الحضور في السجلات الأخيرة',
              value: attendance ?? 0,
              unit: '٪',
              empty: attendance === null,
              delta: attendance === null ? attendanceEmpty : attendance >= 75 ? 'عند حدّ 75 أو أعلى' : 'تحت حدّ 75',
              deltaTone: attendance === null ? 'neutral' : attendance >= 75 ? 'positive' : 'danger',
            },
            {
              label: 'متوسط الدرجات المسجّلة',
              value: grade ?? 0,
              unit: '٪',
              empty: grade === null,
              delta: grade === null ? gradeEmpty : undefined,
            },
            {
              label: 'نسبة التقييمات المجتازة',
              value: passRate ?? 0,
              unit: '٪',
              empty: passRate === null,
              delta: passRate === null ? gradeEmpty : 'تقييمات عند 50 فأعلى',
              deltaTone: passRate === null ? 'neutral' : passRate >= 50 ? 'positive' : 'danger',
            },
          ]}
        />
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        items={tabItems}
        wrapOnMobile
      />

      {tab === 'students' && (
        <SheetSection title={words.provider ? 'قائمة المتدرّبين. تحليل لحظي' : 'قائمة الطلاب. تحليل لحظي'}>
          {students.isPending ? (
            <ListSkeleton rows={4} />
          ) : students.isError ? (
            <ErrorState
              message={words.provider ? 'تعذَّر تحميل قائمة المتدرّبين' : 'تعذَّر تحميل قائمة الطلاب'}
              error={students.error}
              onRetry={() => students.refetch()}
            />
          ) : students.data.length === 0 ? (
            <EmptyState illustration="empty-list"
              icon={Users}
              title={words.provider ? 'لا يوجد متدرّبون مسجَّلون' : 'لا يوجد طلاب مسجَّلون'}
              description={words.provider ? 'ستظهر قائمة المتدرّبين هنا فور تسجيلهم في الدورة.' : 'ستظهر قائمة الطلاب هنا فور تسجيلهم في المقرّر.'}
            />
          ) : (
            <>
              {/* Risk-level filter — the page's authored moment: on a filter
                  change non-matching rows fade between shades (is-dim) while
                  matching rows keep their color, mirroring the matrix.
                  R305: the group rides the shared .hr-toolbar grammar. */}
              <div className="hr-toolbar" role="group" aria-label="تصفية بمستوى المخاطر">
                {([
                  { v: 'all' as const, label: 'الكل' },
                  { v: 'OK' as const, label: RISK_LABEL.OK },
                  { v: 'WATCH' as const, label: RISK_LABEL.WATCH },
                  { v: 'AT_RISK' as const, label: RISK_LABEL.AT_RISK },
                  { v: 'CRITICAL' as const, label: RISK_LABEL.CRITICAL },
                ]).map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    className={`filter-pill${riskFilter === o.v ? ' on' : ''}`}
                    aria-pressed={riskFilter === o.v}
                    onClick={() => setRiskFilter(o.v)}
                  >
                    {o.label}
                    <span className="filter-pill-count">{riskCounts[o.v]}</span>
                  </button>
                ))}
              </div>
              <div className="flex-col gap-2">
                {students.data.map((s) => (
                  <StudentRow
                    key={s.studentId}
                    student={s}
                    dimmed={riskFilter !== 'all' && (lacksRiskEvidence(s) || s.riskLevel !== riskFilter)}
                  />
                ))}
              </div>
            </>
          )}
        </SheetSection>
      )}

      {tab === 'curriculum' && (
        <SheetSection
          title="اقتراح هيكل منهج (نسخة أولى)"
          aside={
            /* R305: the tab's one primary action rides the ember-flavored
             * .hr-cta emphasis cap (never a re-painted .btn). */
            <button
              type="button"
              className="btn primary sm hr-cta"
              onClick={onSuggest}
              disabled={suggest.isPending}
            >
              {suggest.isPending ? 'جارٍ الاقتراح…' : suggest.data ? 'إعادة الاقتراح' : 'اقتراح هيكل المنهج'}
              <Icon icon={RefreshCw} size={16} />
            </button>
          }
        >
          {suggest.isError && (
            <div className="inline-retry" role="alert" style={{ marginBlockEnd: 'var(--sp-3)' }}>
              <span className="text-sm text-muted">تعذَّر اقتراح هيكل المنهج.</span>
              <button type="button" className="btn ghost sm" onClick={onSuggest}>
                <Icon icon={RefreshCw} size={16} /> إعادة المحاولة
              </button>
            </div>
          )}
          {!suggest.data && !suggest.isPending && (
            /* r149 (R3-A1 #6): EmptyState الكنونية — حالة «كيف تبدأ». */
            <EmptyState
              icon={Lightbulb}
              title="ابدأ باقتراح ذكي"
              description={words.provider ? 'اقتراح قالبيّ لهيكل منهج بمطابقة اسم الدورة؛ التحليل الذكيّ للمحتوى قادم لاحقًا.' : 'اقتراح قالبيّ لهيكل منهج بمطابقة اسم المقرّر؛ التحليل الذكيّ للمحتوى قادم لاحقًا.'}
            />
          )}
          {suggest.data && (
            <>
              <div className="ai-rationale" style={{ ['--track-accent' as never]: accent }}>
                <div className="text-xs text-muted">{suggest.data.rationale}</div>
                <div className="flex gap-2 flex-wrap" style={{ marginBlockStart: 'var(--sp-2)' }}>
                  <Badge>{countAr(suggest.data.outline.length, ['فصل واحد', 'فصلان', 'فصول', 'فصلاً'])}</Badge>
                  <Badge color="brand">{countAr(suggest.data.suggestedTotalLectures, ['محاضرة مقترحة واحدة', 'محاضرتان مقترحتان', 'محاضرات مقترحة', 'محاضرة مقترحة'])}</Badge>
                  {suggest.data.currentLectureCount > 0 && (
                    <Badge color="green">{countAr(suggest.data.currentLectureCount, ['محاضرة موجودة واحدة', 'محاضرتان موجودتان', 'محاضرات موجودة', 'محاضرة موجودة'])}</Badge>
                  )}
                </div>
              </div>
              <div className="flex-col gap-3">
                {suggest.data.outline.map((ch, i) => (
                  <div key={i} className="curriculum-chapter">
                    <div className="curriculum-chapter-head" style={{ color: accentInk }}>
                      <span>{ch.title}</span>
                      <Badge>{countAr(ch.estLectures, ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة'])}</Badge>
                    </div>
                    <ul className="curriculum-topics">
                      {ch.topics.map((t) => (
                        <li key={t}><Icon icon={ArrowUpRight} size={16} style={{ color: accentInk }} /> {t}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="ai-next-steps">
                <div className="text-xs text-subtle" style={{ marginBlockEnd: 'var(--sp-2)' }}>الخطوات التالية</div>
                <ol className="ai-steps-list">
                  {suggest.data.nextSteps.map((s) => (
                    <li key={s} className="text-sm">{s}</li>
                  ))}
                </ol>
              </div>
            </>
          )}
        </SheetSection>
      )}
      {tab === 'authoring' && canAuthor && offeringId && (
        <CurriculumAuthoringPanel offeringId={offeringId} accent={accent} />
      )}
    </div>
    </div>
  );
}

function StudentRow({ student, dimmed }: { student: TeacherStudentRow; dimmed: boolean }) {
  const attendance = observedAttendance(student);
  const grade = recordedGrade(student.avgGrade, student);
  const noEvidence = lacksRiskEvidence(student);
  return (
    <div
      className={`risk-row hr-edge${dimmed ? ' is-dim' : ''}`}
      data-severity={noEvidence ? undefined : RISK_SEV[student.riskLevel]}
    >
      <UserAvatar initials={student.avatarInitials ?? student.name.slice(0, 2)} color={student.avatarColor ?? undefined} size={38} />
      <div className="flex-1">
        <div className="risk-row-name">{student.name}</div>
        <div className="risk-row-meta">
          <bdi className="font-mono text-xxs">{student.universityId}</bdi>
          <span><Icon icon={ClipboardCheck} size={16} /> {attendance === null ? (student.metricEvidence ? 'لا حضور مسجّل' : 'الحضور غير متاح') : <>حضور مسجّل <bdi>{formatPctValue(attendance)}</bdi></>}</span>
          <span><Icon icon={BarChart3} size={16} /> {grade === null ? (student.metricEvidence ? 'لا درجات مسجّلة' : 'الدرجة غير متاحة') : <>درجة <bdi>{formatPctValue(grade)}</bdi></>}</span>
          <span><Icon icon={BookOpen} size={16} /> متابعة <bdi>{formatPctValue(student.watchPct)}</bdi></span>
        </div>
        {student.signals.length > 0 && (
          <div className="risk-row-meta" style={{ marginBlockStart: 'var(--sp-1)' }}>
            {student.signals.map((s) => <span key={s} className="sg-flag" data-tone="warning">{s}</span>)}
          </div>
        )}
        {/* With no evidence and no signal the suggestion is only «الأداء مستقر». */}
        {(!noEvidence || student.signals.length > 0) && (
          <div className="risk-row-suggestion">
            <Icon icon={Lightbulb} size={16} style={{ color: 'var(--gold-ink)' }} /> {student.suggestion}
          </div>
        )}
      </div>
      <div className="risk-row-score">
        {noEvidence ? <span className="text-muted">لا بيانات</span> : (
          <>
            <div className="risk-row-pct"><bdi>{formatPctValue(student.riskScore)}</bdi></div>
            <span className="sg-flag" data-tone={RISK_FLAG_TONE[student.riskLevel]}>{RISK_LABEL[student.riskLevel]}</span>
          </>
        )}
      </div>
    </div>
  );
}
