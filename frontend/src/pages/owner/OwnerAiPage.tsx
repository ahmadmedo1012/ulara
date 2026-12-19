import { Link } from 'react-router-dom';
import { Bot, Sparkles } from 'lucide-react';
import { Bar, Line } from 'react-chartjs-2';
import { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Card, Badge } from '../../components/primitives';
/* R304: the AI console opens with the patterns PageHeader — breadcrumbs
 * back to the owner dashboard; the provider badge rides the header's
 * action slot (a fact about the service, kept beside its title).
 * R359 (W2-e): the console rides the sheet grammar — the KpiBand
 * facts + the framed sections; the feature detail rides the DataSheet
 * (mono numerics + the share meters). */
import { PageHeader as PatternsPageHeader, KpiBand, SheetSection, DataSheet, type DataSheetColumn } from '../../components/patterns';
import {
  ErrorState, EmptyState, ChartSkeleton, TableSkeleton,
} from '../../components/primitives/States';
import { StatStripSkeleton } from '../../components/owner/StripSkeletons';
import { ChartFrame } from '../../components/charts/ChartFrame';
import { cartesianOptions, chartColors, useChartThemeKey } from '../../lib/chartTheme';
import { useOwnerAiMetrics, type AiMetrics } from '../../hooks/useOwner';
import { useAiConfig, useAiServiceStatus, useAiConnectionCheck } from '../../hooks/useResources';
import { useReducedMotion } from '../../components/motion';
import { formatNum, formatPctValue } from '../../utils/numbers';
import { Icon } from '../../components/Icon';
import { PlugZap, RefreshCw } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend, Filler);

const FEATURE_LABELS: Record<string, string> = {
  chat: 'المحادثة',
  quiz_gen: 'توليد الاختبارات',
  research_assist: 'المساعد البحثي',
  translation: 'الترجمة',
};

/** Arabic label for a feature key, bidi-isolated when unknown (raw enum). */
function featureLabel(feature: string) {
  return FEATURE_LABELS[feature] ?? <bdi>{feature}</bdi>;
}

/* r431 slice 6 (inventory #5) — the backend provider-failure kind
 * (AiFailureKind in backend/src/lib/ai.ts; GET /ai/status parses the
 * leading [a-z_]+ token out of the last failure's telemetry line in
 * ai.routes.ts) is machine diagnostic data, never visible copy — the
 * same Arabic-first voice law that took the ERR_* codes out of
 * ErrorState in slice 1. Each label tracks providerFailureMessage's
 * Arabic meaning for that kind, shortened to this cell («آخر فشل»).
 * An unknown/future kind falls back to the generic Arabic failure
 * text — never the raw kind, never invented specifics. The seat
 * carries no data-attribute, so no support-code plumbing is added
 * (smallest honest option). */
const FAILURE_KIND_LABELS: Record<string, string> = {
  timeout: 'انتهاء مهلة النموذج',
  rate_limited: 'تجاوز حدّ الاستخدام',
  provider_rejected: 'رفض المزوّد الطلب',
  provider_error: 'خطأ من جانب المزوّد',
  transport: 'تعذّر الوصول إلى المزوّد',
  invalid_response: 'ردّ غير صالح من النموذج',
};

const GENERIC_FAILURE_LABEL = 'فشل غير مصنّف';

/** Arabic label for a backend failure kind — the raw kind never renders. */
function failureKindLabel(kind: string | null | undefined) {
  if (!kind) return '—';
  return FAILURE_KIND_LABELS[kind] ?? GENERIC_FAILURE_LABEL;
}

/* ── R359 (W2-e): the feature-detail register — the DataSheet with
   the share meters (each meter keeps its authored staggered fill,
   owner.css §6-b, now inside the sheet's cell). A typed local sheet:
   the columns need the resolved payload's totalTokens denominator. */
function FeatureDetailSheet({
  rows, totalTokens,
}: {
  rows: AiMetrics['byFeature'];
  totalTokens: number;
}) {
  const columns: DataSheetColumn<AiMetrics['byFeature'][number]>[] = [
    {
      key: 'feature',
      label: 'الميزة',
      render: (f) => <span className="sg-cell-title ulara-lc-2 ulara-break">{featureLabel(f.feature)}</span>,
    },
    {
      key: 'count',
      label: 'الطلبات',
      numeric: true,
      render: (f) => formatNum(f.count),
    },
    {
      key: 'tokens',
      label: 'التوكنات',
      numeric: true,
      render: (f) => formatNum(f.tokens),
    },
    {
      key: 'share',
      label: 'الحصة من التوكنات',
      render: (f) => {
        const share = totalTokens > 0 ? (f.tokens / totalTokens) * 100 : 0;
        return (
          <span className="owner-share ulara-break" title={`${formatNum(f.tokens)} من ${formatNum(totalTokens)} توكن`}>
            <span className="owner-share-track" aria-hidden>
              <span className="owner-share-fill" style={{ inlineSize: `${share}%` }} />
            </span>
            <bdi className="owner-num ulara-break">{formatPctValue(share, 0)}</bdi>
          </span>
        );
      },
    },
  ];
  return <DataSheet caption="تفاصيل الاستخدام حسب الميزة" columns={columns} rows={rows} />;
}

/** The StatStrip's shape-matched pending placeholder (R190 D4 — the
 *  resolved band is the strip, so the strip's cells are what the
 *  skeleton must occupy; the shared KpiSkeleton's .metric boxes were
 *  the old icon-tile band's shape) — r299: consumed from the owner
 *  family's shared StripSkeletons helper (the local twin died). */

export function OwnerAiPage() {
  const aiMetrics = useOwnerAiMetrics();
  const data = aiMetrics.data;
  /* r351 AI-4 — the provider console: the honest service card
   * (GET /ai/status: label, route, key PRESENCE boolean, last failure
   * class, today's tokens) + the live connection check (ONE minimal
   * round trip, server-side). The key itself never crosses the wire —
   * presence only. */
  const serviceStatus = useAiServiceStatus();
  const connectionCheck = useAiConnectionCheck();
  /* r164-i: which engine answers — the r160 honest-surface badge
   * (GET /ai/config) landed on the student assistant page only; the
   * OWNER console that MONITORS the AI service never said whether a
   * real model or the local composer produced these numbers. The
   * endpoint is auth-only (any role), cached 5 min, and fail-soft
   * here: no answer (pending/error) renders NO badge rather than a
   * guessed one. */
  const aiConfig = useAiConfig();
  /* r175: any non-local label is a real external LLM (openrouter is a
   * real value now — the label stays honest, the check is «ليس محليًا»). */
  const isRealLlm = aiConfig.data?.provider != null && aiConfig.data.provider !== 'local';
  // Remounts each chart canvas when the light/dark theme flips.
  const themeKey = useChartThemeKey();
  // Baking the reduced-motion animation profile into memoized options
  // requires re-building them when the OS flag flips mid-session too.
  const reducedMotion = useReducedMotion();

  // Chart data/options are memoized (audit 11-f P2-2 — same treatment as
  // the other owner chart pages): react-chartjs-2 re-applies any
  // identity-changed prop with an animated chart.update(), so both charts
  // used to churn on every unrelated re-render. themeKey participates
  // because chartColors()/cartesianOptions() resolve CSS custom properties
  // at call time — the remounted canvas must re-resolve them.
  const c = useMemo(() => {
    void themeKey;
    return chartColors();
  }, [themeKey]);

  const barData = useMemo(() => ({
    labels: (data?.byFeature ?? []).map((f) => FEATURE_LABELS[f.feature] ?? f.feature),
    datasets: [{
      label: 'عدد الطلبات',
      data: (data?.byFeature ?? []).map((f) => f.count),
      backgroundColor: c.accent,
      borderRadius: 0,
    }],
  }), [data, c]);

  const lineData = useMemo(() => ({
    labels: (data?.trend ?? []).map((t) => t.date.slice(5)),
    datasets: [{
      label: 'الطلبات اليوميّة',
      data: (data?.trend ?? []).map((t) => t.count),
      borderColor: c.success,
      backgroundColor: `color-mix(in srgb, ${c.success} 12%, transparent)`,
      fill: true,
      tension: 0.4,
      pointRadius: 4,
      pointBackgroundColor: c.success,
    }],
  }), [data, c]);

  const chartOptions = useMemo(() => {
    void themeKey;
    void reducedMotion;
    return cartesianOptions();
  }, [themeKey, reducedMotion]);

  return (
    /* r305-A8 «ds»: page-root marker — the scoped sheet keys every
       rule off .r305ao; the provider badge stays the r160 honest read. */
    <div className="page r305ao">
      <PatternsPageHeader icon={Sparkles}
        title="مركز الذكاء الاصطناعيّ"
        eyebrow="مالك المنصّة"
        description="مراقبة استخدام وأداء خدمات الذكاء الاصطناعيّ"
        breadcrumbs={[{ label: 'لوحة المالك', to: '/owner/dashboard' }, { label: 'مركز الذكاء الاصطناعيّ' }]}
        /* R341 D11: the [09] nav-order gutter numeral (OWNER_NAV
         * register — the D10 quality precedent). */
        /* The r160 honesty contract on the monitoring side too: the
            badge names the real model when one answers, and says
            «محليّ» — not an LLM name — when the local composer does.
            D11 (D8/D10 header-CTA precedent): the service's sibling
            surfaces ride beside it — the system console where the
            AI daily-limit setting + feature flags live (primary) and
            the realtime board that counts AI requests/minute (ghost).
            Navigation-only; monitoring writes nothing. */
        actions={(
          <>
            <Link to="/owner/system" className="btn accent sm">النظام والتشغيل</Link>
            <Link to="/owner/realtime" className="btn ghost sm">المراقبة الحيّة</Link>
            {aiConfig.data && (
              /* r299: brand, not gold — R197 reserves gold for
                 achievements; this badge names the provider (a fact,
                 not a reward). */
              <Badge color="brand" icon={Sparkles}>
                {isRealLlm && aiConfig.data?.model ? <bdi>{aiConfig.data.model}</bdi> : 'محليّ'}
              </Badge>
            )}
          </>
        )}
      />

      {/* r351 AI-4 — بطاقة المزوّد: الحالة الصادقة + فحص الاتصال.
          الوضع المحليّ يحمل تعليمات الإعداد بدل الأرقام. */}
      <SheetSection index="01" caption="PROVIDER" title="حالة المزوّد">
        {serviceStatus.isError ? (
          <p className="text-sm text-muted ulara-break">تعذّر جلب حالة المزوّد.</p>
        ) : serviceStatus.data?.local ? (
          <div className="owner-ai-provider-local">
            <p className="text-sm ulara-break">الوضع المحليّ — الملحّن القالبيّ يجيب، بلا نموذج خارجيّ.</p>
            <p className="text-xs text-muted ulara-break">
              للتفعيل: اضبط <code>AI_PROVIDER=openai</code> و<code>AI_BASE_URL</code> و<code>AI_API_KEY</code> و<code>AI_MODEL</code> — الوصفة الكاملة في docs/deployment.md §3.2.
            </p>
          </div>
        ) : serviceStatus.data ? (
          <div className="owner-ai-provider-grid">
            <div>
              <span className="text-xs text-muted">المزوّد</span>
              <p className="owner-num ulara-break"><bdi>{serviceStatus.data.provider}</bdi></p>
            </div>
            <div>
              <span className="text-xs text-muted">المسار</span>
              <p className="owner-num ulara-break"><bdi>{serviceStatus.data.model ?? '—'}</bdi></p>
            </div>
            <div>
              <span className="text-xs text-muted">المفتاح</span>
              <p className="ulara-break">{serviceStatus.data.keyPresent ? 'مضبوط' : 'غائب'}</p>
            </div>
            <div>
              <span className="text-xs text-muted">توكنات اليوم</span>
              <p className="owner-num ulara-break"><bdi>{formatNum(serviceStatus.data.todayTokens)}</bdi></p>
            </div>
            <div>
              <span className="text-xs text-muted">آخر فشل</span>
              <p className="ulara-break">{serviceStatus.data.lastError ? failureKindLabel(serviceStatus.data.lastError.kind) : 'لا شيء'}</p>
            </div>
            <div className="owner-ai-provider-check">
              <button
                type="button"
                className="btn accent sm"
                onClick={() => connectionCheck.mutate()}
                disabled={connectionCheck.isPending}
              >
                <Icon icon={connectionCheck.isPending ? RefreshCw : PlugZap} size={16} />
                {connectionCheck.isPending ? 'جارٍ الفحص…' : 'فحص الاتصال'}
              </button>
              {connectionCheck.data && (
                <p
                  className="text-xs"
                  role="status"
                  style={{ color: connectionCheck.data.ok ? 'var(--success)' : 'var(--danger)' }}
                >
                  {connectionCheck.data.message}
                  {connectionCheck.data.ok && connectionCheck.data.model ? (
                    <> — <bdi>{connectionCheck.data.model}</bdi></>
                  ) : null}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted" aria-busy="true">جارٍ الجلب…</p>
        )}
      </SheetSection>

      {aiMetrics.isPending ? (
        <>
          {/* Shape-matched skeletons — one per card the data will fill. */}
          <StatStripSkeleton />
          <div className="owner-ai-chart-grid">
            <Card title="الطلبات حسب الميزة"><ChartSkeleton height={240} /></Card>
            <Card title="اتّجاه الاستخدام (7 أيّام)"><ChartSkeleton height={240} /></Card>
          </div>
          <Card title="تفاصيل الاستخدام حسب الميزة"><TableSkeleton rows={4} cols={4} /></Card>
        </>
      ) : aiMetrics.isError || !data ? (
        <Card>
          <ErrorState error={aiMetrics.error} onRetry={() => aiMetrics.refetch()} />
        </Card>
      ) : (
        <>
          {/* R359 (W2-e) — the KPI band: Latin unit runs join tight as
              pre-formatted strings (6A10-3 keeps the values whole-number
              honest — 97.4→97, 812.6→813; the tenth-precision raws never
              render). */}
          <KpiBand
            items={[
              {
                index: '01',
                caption: 'REQUESTS',
                label: 'إجمالي الطلبات',
                value: data.totalRequests,
                delta: 'تراكميّة على المنصّة',
              },
              {
                index: '02',
                caption: 'TOKENS',
                label: 'إجمالي التوكنات',
                /* r431 slice 6: the M-scale value rides the house
                   formatter (mirrors AppDownloadPage's formatApkSize —
                   formatNum at /1_000_000 with ≤1 fraction digit) so
                   grouping/decimals follow the one number law instead
                   of a raw toFixed(1) spelling. Magnitude unchanged. */
                value: data.totalTokens >= 1_000_000
                  ? `${formatNum(data.totalTokens / 1_000_000, { maximumFractionDigits: 1 })}M`
                  : data.totalTokens,
                delta: 'مقيسة من المزوّد',
              },
              {
                index: '03',
                caption: 'SUCCESS',
                label: 'معدّل النجاح',
                value: formatPctValue(data.successRate, 0),
                delta: data.successRate >= 90 ? 'تشغيل مستقرّ' : 'راجع الأعطال الأخيرة',
                deltaTone: data.successRate >= 90 ? 'positive' : 'danger',
              },
              {
                index: '04',
                caption: 'LATENCY',
                label: 'متوسّط الاستجابة',
                value: `${Math.round(data.avgLatencyMs)}ms`,
                delta: 'زمن الردّ المتوسط',
              },
            ]}
          />

          {/* R359 (W2-e): the two chart sections ride the lateral rhythm. */}
          <div className="sg-cols" data-cols="2">
            <SheetSection index="02" caption="BY FEATURE" title="الطلبات حسب الميزة">
              {(data.byFeature ?? []).length === 0 ? (
                <EmptyState illustration="empty-list"
                  icon={Bot}
                  title="لا توجد طلبات لعرضها"
                  /* r165g (truthfulness): the old copy claimed AI
                   * services are ENABLED «عبر أعلام الميزات وإعدادات
                   * المنصّة» and linked to /owner/system to do so — a
                   * claim nothing in the backend backs (no route reads
                   * FeatureFlag/PlatformSetting). The honest empty
                   * state: metrics arrive with the first recorded
                   * request; the service's availability is decided by
                   * the server's provider configuration. */
                  description="مؤشّرات الاستخدام تظهر فور تسجيل أوّل طلب. الجهوزيّة تحدّدها إعدادات المزوّد على الخادم لا هذه الصفحة."
                />
              ) : (
                <ChartFrame
                  ariaLabel="مخطط أعمدة. عدد طلبات الذكاء الاصطناعيّ لكل ميزة"
                  summary={`أكثر الميزات استخداماً: ${FEATURE_LABELS[data.byFeature.reduce((a, b) => (b.count > a.count ? b : a)).feature] ?? '. '}.`}
                  table={{
                    caption: 'الطلبات حسب الميزة',
                    columns: ['الميزة', 'الطلبات'],
                    rows: data.byFeature.map((f) => [FEATURE_LABELS[f.feature] ?? f.feature, f.count]),
                  }}
                  height={240}
                >
                  <Bar key={themeKey} data={barData} options={chartOptions as unknown as never} />
                </ChartFrame>
              )}
            </SheetSection>

            <SheetSection index="03" caption="USAGE TREND" title="اتّجاه الاستخدام (7 أيّام)">
              {(data.trend ?? []).length === 0 ? (
                <EmptyState illustration="empty-list" title="لا توجد بيانات بعد" description="يُرسم الاتّجاه فور تسجيل أوّل طلب." />
              ) : (
                <ChartFrame
                  ariaLabel="مخطط خطّي لاتّجاه الاستخدام. الطلبات اليوميّة على مدى 7 أيّام"
                  summary={`ذروة الاستخدام ${formatNum(Math.max(...data.trend.map((t) => t.count)))} طلب في يوم واحد.`}
                  table={{
                    caption: 'اتّجاه الاستخدام اليومي',
                    columns: ['اليوم', 'الطلبات'],
                    rows: data.trend.map((t) => [t.date, t.count]),
                  }}
                  height={240}
                >
                  <Line key={themeKey} data={lineData} options={chartOptions as unknown as never} />
                </ChartFrame>
              )}
            </SheetSection>
          </div>

          {(data.byFeature ?? []).length > 0 && (
            <SheetSection index="04" caption="FEATURE DETAIL" title="تفاصيل الاستخدام حسب الميزة" pad="none">
              {/* The authored moment stays: each share meter fills from
                  its inline-start edge on load, staggered per row
                  (owner.css §6-b) — now inside the sheet's cell. */}
              <FeatureDetailSheet rows={data.byFeature} totalTokens={data.totalTokens} />
            </SheetSection>
          )}
        </>
      )}
    </div>
  );
}
