import { CheckCircle2, Activity, RefreshCw, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Badge } from '../../components/primitives';
import { StatStrip } from '../../components/primitives/Ledger';
/* R304: the alerts board opens with the patterns PageHeader —
 * breadcrumbs back to the owner dashboard.
 * R359 (W2-e): the board rides the sheet grammar — the open feed
 * rides the framed OPEN ALERTS section. The KPI StatStrip stays
 * verbatim: its .stat-cell anatomy + the meta-driven counts are
 * pinned (r165g/6A10-2), and the grammar already re-keys the strip
 * onto the band register (r359-grammar.css §15). */
import { PageHeader as PatternsPageHeader, SheetSection } from '../../components/patterns';
import { EmptyState, ErrorState, Skeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { ConfirmDialog } from '../../components/owner/ConfirmDialog';
import { EvidenceDisclosure, OperationalAlertEvidence } from '../../components/owner/OperationalEvidence';
import { apiErrorMessage } from '../../hooks/useResources';
import { useOwnerAlertsFeed, useResolveAlert, type OperationalAlert } from '../../hooks/useOwner';
import { SEVERITY_LABELS, SEVERITY_COLORS, CATEGORY_LABELS, isCriticalAlert, operationalAlertTitleLabel, operationalAlertMessageLabel } from '../../lib/ownerLabels';
import { toast } from '../../lib/toast';
import { formatDate, formatNum, formatTime } from '../../utils/numbers';
/* r424-F7: the card's far-edge stamp reads RELATIVE («منذ 3 ساعات») —
 * operational triage is «how fresh is this», and the absolute
 * calendar stamp now rides the title tooltip only. */
import { formatRelativeArShort } from '../../lib/format';

/* severity 'error' added 17-a2 (15-a P1-6) and the maps hoisted to
 * lib/ownerLabels.ts by 22-b (4-A7 P1-1) so the System page renders
 * the same vocabulary — one console, one set of words. */

/* Deliberately local (13-14/14-2 audit): NOT lib/format.formatDateTimeAr
 * — this shape renders the default-locale ar-LY date plus a separately
 * formatted 2-digit hour:minute, while the lib helper uses one combined
 * Intl call (medium date + short time). Swapping would change rendered
 * copy; fold only if a lib export with this exact shape is ever added. */
function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return formatDate(d) + ' ' + formatTime(d, { hour: '2-digit', minute: '2-digit' });
}

/** Shape-matched skeleton for the alert-card list — a badge row, a
 *  title line and a message line per card (craft floor: never a bare
 *  spinner where the shape is known). */
function AlertListSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      {[0, 1, 2].map((i) => (
        <div key={i} className="owner-alert-skel">
          <div className="owner-alert-skel-head">
            <Skeleton width={54} height={20} rounded="var(--r-full)" />
            <Skeleton width={90} height={13} />
            <Skeleton width="45%" height={13} />
            <span style={{ flex: 1 }} />
            <Skeleton width={110} height={11} />
          </div>
          <Skeleton width="94%" height={12} />
          <div style={{ marginBlockStart: 'var(--sp-2)' }}>
            <Skeleton width="62%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OwnerAlertsPage() {
  const alertsQuery = useOwnerAlertsFeed();
  const resolveAlert = useResolveAlert();
  const feed = alertsQuery.data;
  const alerts = feed?.data ?? [];
  const meta = feed?.meta;

  /* r251: resolving an operational alert is a consequential action —
   * it closes the alert and writes an audit row — so the button ASKS
   * first. The dialog names what happens; the mutation only fires
   * from the dialog's confirm (the toast stays the success channel). */
  const [resolveTarget, setResolveTarget] = useState<OperationalAlert | null>(null);

  // The card disappears after a successful refresh. Keep the receipt the
  // same whether the owner confirmed in the dialog or retried inline.
  const showResolved = () => toast.success('أُغلق التنبيه وسُجّلت العمليّة في سجلّ النشاط.', { title: 'تمّ حلّ التنبيه' });

  /** Dialog confirm — awaits the mutation so the dialog's in-flight
   *  lock holds until the server answers, then closes. */
  const confirmResolve = async (alert: OperationalAlert) => {
    try {
      await resolveAlert.mutateAsync(alert.id, { onSuccess: showResolved });
    } catch {
      // The mutation already exposes the error and retry on this alert's row.
    } finally {
      setResolveTarget(null);
    }
  };

  // The current API reports global counts separately from the latest 50 rows.
  // A legacy response without meta cannot tell us the number of open alerts.
  const kpiValue = (n: number | undefined) =>
    alertsQuery.isPending ? '…' : alertsQuery.isError || n === undefined ? '—' : <bdi>{formatNum(n)}</bdi>;
  const kpiHint = alertsQuery.isPending ? 'جارٍ التحميل' : alertsQuery.isError ? 'تعذّر التحديث' : !meta ? 'الإجمالي غير متاح' : undefined;
  const numbered = alerts.map((alert, index) => ({ alert, index }));
  const groups = [
    { id: 'urgent', name: 'أولوية عالية: حرج أو خطأ', rows: numbered.filter(({ alert }) => isCriticalAlert(alert)) },
    { id: 'warning', name: 'تحذيرات', rows: numbered.filter(({ alert }) => alert.severity === 'warning') },
    { id: 'other', name: 'معلومات وتنبيهات أخرى', rows: numbered.filter(({ alert }) => !isCriticalAlert(alert) && alert.severity !== 'warning') },
  ];

  return (
    /* r305-A8 «ds»: page-root marker — severity cards, tones and
       states all key off the scoped sheet's .r305ao selector. */
    <div className="page r305ao">
      <PatternsPageHeader icon={Bell}
        title="التنبيهات التشغيليّة"
        eyebrow="مالك المنصّة"
        description="إدارة ومراقبة التنبيهات والحوادث التشغيليّة. مباشرة من سجلّ المنصّة."
        breadcrumbs={[{ label: 'لوحة المالك', to: '/owner/dashboard' }, { label: 'التنبيهات التشغيليّة' }]}
        /* R341 D11: the [11] nav-order gutter numeral (OWNER_NAV
         * register — the D10 quality precedent). */
        /* D11 (D8/D10 header-CTA precedent): the board's sibling
         * surfaces — the live monitor the service readouts ride
         * (primary) + the system console the sync/storage health
         * lives in (ghost). The in-card resolve actions stay on
         * their alert rows. */
        actions={(
          <>
            <Link to="/owner/realtime" className="btn accent sm">المراقبة الحيّة</Link>
            <Link to="/owner/system" className="btn ghost sm">النظام والتشغيل</Link>
          </>
        )}
      />

      {/* R190 (D4): the typographic stat strip — was the grid-3 icon
          tiles. The severity state the old `color` prop painted on the
          tile box now rides the trend note's tone (up = green ink /
          down = red ink) — the same semantics, the strip's language. */}
      <StatStrip
        ariaLabel="مؤشرات التنبيهات التشغيليّة"
        cells={[
          {
            label: 'تنبيهات مفتوحة',
            value: kpiValue(meta?.total),
            trend: kpiHint,
          },
          {
            label: 'أولوية عالية (حرج أو خطأ)',
            value: kpiValue(meta?.critical),
            trend: kpiHint ?? (meta && meta.critical > 0 ? 'متابعة بالأولوية' : undefined),
            trendTone: !kpiHint && meta && meta.critical > 0 ? 'down' : 'flat',
          },
          {
            label: 'تحذيرات',
            value: kpiValue(meta?.warning),
            trend: kpiHint,
          },
        ]}
      />

      {/* r299: «التنبيهات المفتوحة» — the KPI above says «مفتوحة», the
          dashboard band says «مفتوحة»; one console, one word for one
          concept («نشطة» described a different state on other pages). */}
      <SheetSection index="01" caption="OPEN ALERTS" title="التنبيهات المفتوحة">
        {alertsQuery.isPending ? (
          <AlertListSkeleton />
        ) : alertsQuery.isError ? (
          <ErrorState error={alertsQuery.error} onRetry={() => alertsQuery.refetch()} />
        ) : alerts.length === 0 ? (
          <EmptyState illustration="empty-list"
            icon={CheckCircle2}
            title={meta?.total === 0 ? 'لا توجد تنبيهات مفتوحة' : 'لا توجد تنبيهات في القائمة المعروضة'}
            description="يمكنك متابعة آخر العمليات في سجلّ النشاط."
            action={(
              <Link to="/owner/activity" className="btn ghost sm">
                <Icon icon={Activity} size={16} />
                استعراض سجلّ النشاط
              </Link>
            )}
          />
        ) : (
          <div className="owner-alert-feed">
            <p className="owner-alert-window">
              {meta ? (<>المعروض من أحدث التنبيهات: <bdi>{formatNum(alerts.length)}</bdi> من <bdi>{formatNum(meta.total)}</bdi>.</>)
                : (<>التنبيهات في القائمة المعروضة: <bdi>{formatNum(alerts.length)}</bdi>. العدد الإجمالي غير متاح.</>)}
            </p>
            {groups.filter(({ rows }) => rows.length > 0).map((group) => (
              <section key={group.id} className="owner-alert-group" aria-labelledby={`owner-alert-${group.id}`}>
                <h3 id={`owner-alert-${group.id}`}>{group.name}</h3>
                {group.rows.map(({ alert, index }) => {
                  // Per-card mutation state (audit 0-e P2-36): only the
                  // clicked card's button is busy — resolving one alert no
                  // longer disables every other card's action.
                  const resolving = resolveAlert.isPending && resolveAlert.variables === alert.id;
                  const failed = resolveAlert.isError && resolveAlert.variables === alert.id;
                  const title = operationalAlertTitleLabel(alert.title);
                  const stamp = formatTimestamp(alert.createdAt);
                  const context = `${title}، التنبيه ${formatNum(index + 1)}، ${stamp}`;
                  return (
                    <article
                      key={alert.id}
                      aria-label={context}
                      className={`owner-alert-card ${alert.severity}`}
                      style={{ '--owner-alert-i': index } as CSSProperties}
                    >
                      <div className="owner-alert-card-header">
                        <Badge color={SEVERITY_COLORS[alert.severity] ?? 'brand'}>
                          {SEVERITY_LABELS[alert.severity] ?? <bdi className="ulara-break">{alert.severity}</bdi>}
                        </Badge>
                        {/* A static category label — Badge (a span), not a
                            Pill (a button the user can't actually press). */}
                        <Badge>{CATEGORY_LABELS[alert.category] ?? <bdi className="ulara-break">{alert.category}</bdi>}</Badge>
                        {/* r431 slice 18: the backend writes the machine code
                            as the title (operational-alerts title=code) — the
                            card shows the Arabic label, the raw code rides
                            data-support-code on this seat (slice-1/14 pattern). */}
                        <span className="title ulara-lc-2 ulara-break" data-support-code={alert.title || undefined}>{title}</span>
                        <time className="time ulara-break" dateTime={alert.createdAt} title={stamp}>{formatRelativeArShort(alert.createdAt)}</time>
                      </div>
                      <div className="message ulara-lc-3 ulara-break" dir="auto">{operationalAlertMessageLabel(alert.title, alert.message)}</div>
                      <EvidenceDisclosure label="عرض السجلّ الأصلي" context={context}>
                        <OperationalAlertEvidence alert={alert} />
                      </EvidenceDisclosure>
                      <div className="actions">
                        <button
                          type="button"
                          className={`btn ${group.id === 'urgent' ? 'primary' : 'ghost'}`}
                          aria-label={`${resolving ? 'جارٍ الحلّ' : 'حلّ التنبيه'}: ${context}`}
                          onClick={() => setResolveTarget(alert)}
                          disabled={resolving}
                        >
                          <Icon icon={CheckCircle2} size={16} />
                          {resolving ? 'جارٍ الحلّ…' : 'حلّ التنبيه'}
                        </button>
                      </div>
                      {failed && (
                        <div className="inline-retry" role="alert">
                          <span className="owner-alert-error ulara-break">
                            {apiErrorMessage(resolveAlert.error, 'تعذّر حلّ التنبيه.')}
                          </span>
                          <button
                            type="button"
                            className="btn ghost sm"
                            aria-label={`إعادة محاولة حلّ التنبيه: ${context}`}
                            onClick={() => resolveAlert.mutate(alert.id, { onSuccess: showResolved })}
                            disabled={resolveAlert.isPending}
                          >
                            <Icon icon={RefreshCw} size={16} />
                            إعادة المحاولة
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        )}
      </SheetSection>

      {/* r251: the resolve confirmation — names the alert, and the
       * consequence: the alert CLOSES and the resolution lands in the
       * audit log; if the underlying condition persists the platform
       * may raise a new alert. Cancel leaves everything untouched. */}
      <ConfirmDialog
        open={resolveTarget !== null}
        title="حلّ التنبيه التشغيلي"
        confirmLabel="حلّ التنبيه"
        danger
        message={resolveTarget
          ? `سيُغلَق التنبيه «${operationalAlertTitleLabel(resolveTarget.title)}» نهائيًّا ويُسجَّل الحل باسمك. إن استمر سببه يُرفع تنبيه جديد.`
          : ''}
        onConfirm={() => (resolveTarget ? confirmResolve(resolveTarget) : Promise.resolve())}
        onCancel={() => setResolveTarget(null)}
      />
    </div>
  );
}
