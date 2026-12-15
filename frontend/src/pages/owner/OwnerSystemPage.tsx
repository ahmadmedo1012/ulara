import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw, CheckCircle2, ChevronDown, Server } from 'lucide-react';
import { Badge, AlertRow } from '../../components/primitives';
import { StatStrip } from '../../components/primitives/Ledger';
/* R359 (W2-e): the console rides the sheet grammar — the patterns
 * PageHeader (the family eyebrow + the [07] OWNER_NAV seat) and the
 * four operational sections ride framed SheetSections (the Card
 * died; each region names itself with its Latin classification). */
import { PageHeader as PatternsPageHeader, SheetSection } from '../../components/patterns';
import { EmptyState, ErrorState, ListSkeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { ToggleSwitch } from '../../components/owner/ToggleSwitch';
import { ConfirmDialog } from '../../components/owner/ConfirmDialog';
import {
  useOwnerFeatureFlags, useToggleFeatureFlag, useOwnerSettings, useUpdateSetting, useOwnerSystem,
} from '../../hooks/useOwner';
import type { FeatureFlag } from '../../hooks/useOwner';
import { SEVERITY_LABELS, SEVERITY_COLORS, CATEGORY_LABELS, operationalAlertTitleLabel, operationalAlertMessageLabel } from '../../lib/ownerLabels';
import { formatDateTimeAr, formatRelativeArShort } from '../../lib/format';
import { toast } from '../../lib/toast';
import { formatNum } from '../../utils/numbers';

/* 22-b (4-A7 P1-1): the severity/category label maps now live in
 * lib/ownerLabels.ts — the System page's operational-alert feed and the
 * Alerts page render ONE vocabulary (حرج/خطأ/تحذير/معلومة), never the
 * raw English enums the API ships. */

/* Relative time for nullable timestamps — the shared compact formatter
 * from lib/format.ts (wave 9-a) with this page's '—' null convention. */
function formatRelative(iso: string | null): string {
  return iso ? formatRelativeArShort(iso) : '—';
}

/* formatDateTime is lib/format.formatDateTimeAr (13-14 hand-off, 13-15
 * fold): the local copy was byte-identical to the shared helper.
 *
 * r342 t13: the sync-run feed (سجلّ المزامنة + «آخر مزامنة» KPI cell +
 * the SYNC_ACTION_LABEL/syncRunStatus helpers) is retired — the zu-sync
 * system was dropped upstream (GET /owner/system no longer ships a
 * `sync` block; SyncRun/UniversityFact gone from the DB). The System
 * page keeps storage, alerts, activity, flags and settings intact. */

/** Counted plural for failed setting saves (the toast names the damage). */
function failedSavesLabel(n: number): string {
  if (n === 1) return 'إعداد واحد';
  if (n === 2) return 'إعدادان';
  if (n >= 3 && n <= 10) return `${formatNum(n)} إعدادات`;
  return `${formatNum(n)} إعداداً`;
}

/* ── r164-i: upload-storage truthfulness ──────────────────────────
 *
 * GET /owner/system gains an additive `storage: { driver, persistent }`
 * block (r164-l, backend side). The field is OPTIONAL here: payloads
 * from before that change carry no such block, so every read is
 * defensive and a missing block renders «غير متوفر» — never a guess,
 * never a crash. `persistent: false` is the honest local-driver
 * production state (a Render disk survives nothing): the warning
 * names the damage and the documented owner fix (docs/deployment.md
 * §7.1 «خطوات المالك: تخزين رفعات PDF في الإنتاج» — the numbered
 * docs/12-* tree died in the 1.0 squash; R357 re-pointed the panel
 * to the living section).
 *
 * r167 (reachability): the block gains s3-only additive `reachable` +
 * `checkedAt` from a memoized backend probe. The durability claim is
 * now GATED on the store actually answering — s3 + reachable=true →
 * green «دائمة» with a connected note; s3 + reachable=false → red
 * «مهيَّأ لكن يتعذّر الوصول الآن» (uploads will fail until it returns);
 * fields absent → amber «لم يُتحقق بعد». The LOCAL warning treatment
 * is unchanged. */
const STORAGE_DRIVER_LABEL: Record<string, string> = {
  local: 'محليّ. قرص الخادم',
  s3: 'تخزين كائنات (S3-متوافق)',
};

export function OwnerSystemPage() {
  const flagsQuery = useOwnerFeatureFlags();
  const toggleFlag = useToggleFeatureFlag();
  const settingsQuery = useOwnerSettings();
  const updateSetting = useUpdateSetting();
  const sys = useOwnerSystem();

  const featureFlags = flagsQuery.data ?? [];
  const settings = settingsQuery.data ?? [];

  const [editedSettings, setEditedSettings] = useState<Record<string, string>>({});
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  /* r251: the flag toggle stops being a silent double-click hazard —
   * the switch now ASKS first. While this is set, the dialog owns the
   * change; cancel leaves the flag byte-identical on the server. */
  const [flagConfirm, setFlagConfirm] = useState<FeatureFlag | null>(null);

  const handleSettingChange = (key: string, value: string) => {
    setEditedSettings((prev) => ({ ...prev, [key]: value }));
  };

  /* 22-b (4-A7 P2-4): the save used to fire N parallel fire-and-forget
   * mutations and clear the local edits immediately — a failure left no
   * trace and no retry path. Now every mutation is awaited via
   * Promise.allSettled: full success clears the edits and toasts; any
   * rejection keeps ONLY the failed keys editable (the saved ones drop
   * out of the draft) and the toast names how many failed. */
  const handleSaveSettings = async () => {
    const entries = Object.entries(editedSettings);
    if (entries.length === 0 || savingSettings) return;
    setSavingSettings(true);
    const results = await Promise.allSettled(
      entries.map(([key, value]) => updateSetting.mutateAsync({ key, value })),
    );
    const failedKeys = new Set(
      entries.filter((_, i) => results[i]!.status === 'rejected').map(([key]) => key),
    );
    if (failedKeys.size === 0) {
      setEditedSettings({});
      toast.success('حُفظت الإعدادات المعدَّلة بنجاح.', { title: 'تمّ الحفظ' });
    } else {
      setEditedSettings((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([key]) => failedKeys.has(key))),
      );
      toast.error(
        `تعذّر حفظ ${failedSavesLabel(failedKeys.size)}. أُبقيت قيمه في المحرّر، حاول مجدداً.`,
        // r134 فشل→تعذّر family canon (cross-repo audit): the toast title
        // was the last فشل error verb on this surface.
        { title: 'تعذّر حفظ الإعدادات' },
      );
    }
    setSavingSettings(false);
  };
  /* r251: the toggle's onChange now OPENS the dialog; the mutation
   * itself only fires from the dialog's confirm button. Failure still
   * lands in the inline error row + retry (r176e contract below) —
   * the dialog closes on settle either way, like every sibling
   * confirm (users page pattern: await, then close). */
  const confirmFlagToggle = async (flag: FeatureFlag) => {
    try {
      await toggleFlag.mutateAsync({ slug: flag.slug, enabled: !flag.enabled });
    } finally {
      setFlagConfirm(null);
    }
  };
  /* r176e (D-03): a failed flag flip used to leave the switch at its
   * old server position with NO error and NO retry — the owner either
   * believed the flip landed or never noticed. The house rule every
   * sibling owner mutation follows (settings save above, notifications)
   * now applies: name the failed flag, offer the retry, and re-fire the
   * SAME payload. */
  const retryFlagToggle = () => {
    const vars = toggleFlag.variables;
    if (vars) toggleFlag.mutate(vars);
  };

  const sysData = sys.data;
  /* r167: the s3 durability claim is gated on the probe answer — a
   * configured-but-unreachable store must never read as a green
   * «دائمة». Non-s3 drivers keep the r164-i treatment verbatim. */
  const storage = sysData?.storage;
  const storageDot: 'green' | 'amber' | 'red' | 'neutral' =
    storage?.driver === 's3'
      ? storage.reachable === true
        ? 'green'
        : storage.reachable === false
          ? 'red'
          : 'amber'
      : storage
        ? storage.persistent
          ? 'green'
          : 'amber'
        : 'neutral';
  const storageValue: string =
    storage?.driver === 's3'
      ? storage.reachable === true
        ? 'دائمة'
        : storage.reachable === false
          ? 'مهيَّأ لكن يتعذّر الوصول الآن'
          : 'لم يُتحقق بعد'
      : storage
        ? storage.persistent
          ? 'دائمة'
          : 'لا تنجو من إعادة النشر'
        : '…';

  // Health KPIs derive from the real query state (audit 0-e P0-9): a
  // green "متصل" is only shown when /owner/system actually answered.
  // On error the service card turns into an honest error chip; other
  // values show "—" for unknown (never a fake number, never green).
  const serviceValue = sys.isError ? 'تعذّر الاتصال' : sysData ? 'متصل' : '…';
    const unknownValue = sys.isError ? '—' : '…';

  return (
    /* r305-A8 «ds»: page-root marker — the scoped ops sheet keys
       every rule off .r305ao (stack fields, error entries, meters,
       health rows all live under it). */
    <div className="page r305ao">
      <PatternsPageHeader icon={Server}
        title="النظام والتشغيل"
        eyebrow="مالك المنصّة"
        /* R341 D11: the [07] nav-order gutter numeral (OWNER_NAV
         * register — the D10 quality precedent); R359 (W2-e): the
         * numeral rides the patterns header's eyebrow line. */
        index="07"
        meta={
          sysData && sysData.alerts && sysData.alerts.openCount > 0 ? (
            <span className="owner-badge-counter">
              <bdi>{formatNum(sysData.alerts.openCount)}</bdi>
            </span>
          ) : undefined
        }
        actions={(
          /* D11 (D8/D10 header-CTA precedent): the console's sibling
              board — the operational alerts the health KPI counts
              (primary) rides beside r327 Y7's ONE manual refresh (ghost
              sm + RefreshCw 12 — the owner-family idiom; the console
              refreshes on a single bounded cadence, useOwnerSystem 30s
              while visible, and this button covers the «أحتاجها الآن»
              moment after a deploy or a fix). */
          <>
            <Link to="/owner/alerts" className="btn accent sm">التنبيهات التشغيليّة</Link>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => void sys.refetch()}
              disabled={sys.isFetching}
            >
              <Icon icon={RefreshCw} size={16} />
              {sys.isFetching ? 'جارٍ التحديث…' : 'تحديث'}
            </button>
          </>
        )}
      />

      {/* Real metrics — service health derives from the live query state */}
      <StatStrip
        ariaLabel="مؤشرات حالة النظام"
        cells={[
          /* r351 A2 (Q3): source-restating trend notes retired — the
           * values themselves are the live query state. */
          {
            label: 'حالة الخدمة',
            value: serviceValue,
            trendTone: sysData ? (sysData.alerts.criticalCount > 0 ? 'down' : 'up') : 'flat',
          },
          {
            label: 'تنبيهات حرجة مفتوحة',
            value: sysData ? formatNum(sysData.alerts.criticalCount) : unknownValue,
            trend: sysData ? (sysData.alerts.criticalCount > 0 ? 'تستوجب قرارًا' : 'لا شيء حرجًا') : undefined,
            trendTone: sysData ? (sysData.alerts.criticalCount > 0 ? 'down' : 'up') : 'flat',
          },
          {
            label: 'أحداث آخر 7 أيام',
            value: sysData ? formatNum(sysData.activity.recentEventsLast7Days) : unknownValue,
            trendTone: 'flat',
          },
        ]}
      />

      {/* r164-i: upload-storage truthfulness — the state of the PDF
          upload substrate, straight from the /owner/system payload's
          (optional) storage block. A missing block (older backend) is
          an honest «غير متوفر», never a guessed green. */}
      <SheetSection index="01" caption="UPLOAD STORAGE" title="تخزين الرفعات (PDF)">
        {sys.isPending ? (
          <div className="owner-health-list">
            <div className="owner-health-row">
              <div className="owner-health-dot neutral" />
              <span className="owner-health-label">حالة التخزين</span>
              <span className="owner-health-value">…</span>
            </div>
          </div>
        ) : !sysData?.storage ? (
          <div className="owner-health-list">
            <div className="owner-health-row">
              <div className="owner-health-dot neutral" />
              <span className="owner-health-label">حالة التخزين</span>
              {/* sys.isError degrades to '—' (the service KPI above
                  already carries the error + retry); a resolved payload
                  with no storage block is «غير متوفر» — an older
                  backend, not an unknown state. */}
              <span className="owner-health-value">
                {sys.isError ? '—' : 'غير متوفر'}
              </span>
            </div>
            {/* r351 A2 (Q3): the error hint trimmed to one short
                actionable line; the old-backend explainer note STAYS —
                the r164-i truthfulness pin owns it («لا تُصرّح عن حالة
                تخزين» — why «غير متوفر», never a guess). */}
            {!sys.isError && (
              <p className="text-xs text-subtle ulara-break" style={{ marginBlockStart: 'var(--sp-2)' }}>
                نسخة الخادم الحاليّة لا تُصرّح عن حالة تخزين الرفعات بعد.
              </p>
            )}
            {sys.isError && (
              <p className="text-xs text-subtle ulara-break" style={{ marginBlockStart: 'var(--sp-2)' }}>
                تعذّر جلب حالة النظام — أعد المحاولة من «تحديث».
              </p>
            )}
          </div>
        ) : (
          <div className="owner-health-list">
            {/* r299: the driver row lost its decorative dot — the dots are
                the traffic-light grammar (state), and "which storage
                driver" is a fact; the durability row below is the state. */}
            <div className="owner-health-row">
              <span className="owner-health-label">السائق</span>
              <span className="owner-health-value">
                {STORAGE_DRIVER_LABEL[sysData.storage.driver]
                  ?? <bdi>{sysData.storage.driver}</bdi>}
              </span>
            </div>
            <div className="owner-health-row">
              <div className={`owner-health-dot ${storageDot}`} />
              <span className="owner-health-label">دوام الملفات المرفوعة</span>
              <span className="owner-health-value">{storageValue}</span>
            </div>
            {sysData.storage.driver === 's3' && sysData.storage.reachable === true && (
              <p className="text-xs text-subtle ulara-break" style={{ marginBlockStart: 'var(--sp-2)' }}>
                {/* The connected note carries WHEN it was verified — a
                    probe answer, not a permanent promise. */}
                المخزن متاح — آخر تحقّق: {formatRelative(sysData.storage.checkedAt ?? null)}
              </p>
            )}
            {/* r351 A2 (Q3) revert: the not-yet-probed note STAYS — the
                r167 reachability pin owns it (the amber unknown state
                carries its explaining note, never a guessed green). */}
            {sysData.storage.driver === 's3' && sysData.storage.reachable === undefined && (
              <p className="text-xs text-subtle ulara-break" style={{ marginBlockStart: 'var(--sp-2)' }}>
                لم يتحقّق الخادم من اتصال المخزن بعد — تظهر الحالة هنا بعد أوّل فحص.
              </p>
            )}
            {sysData.storage.driver === 's3' && sysData.storage.reachable === false && (
              <AlertRow
                color="red"
                icon={AlertTriangle}
                title="مخزن الكائنات لا يستجيب. الرفعات الجديدة ستفشل حتى يعود"
                description={(
                  <>
                    السائق مهيّأ بـ<bdi>S3</bdi> لكن آخر فحص لم يتلقَّ ردًّا. تحقّق من متغيّرات{' '}
                    <bdi>S3_*</bdi> في لوحة البيئة ومن حالة المزوّد نفسه — الخطوات الكاملة في{' '}
                    <bdi>docs/deployment.md §7.1</bdi>
                    («خطوات المالك: تخزين رفعات PDF في الإنتاج»).
                  </>
                )}
              />
            )}
            {!sysData.storage.persistent && (
              <AlertRow
                color="amber"
                icon={AlertTriangle}
                title="الرفعات لا تنجو من إعادة النشر. يتطلب إعداد تخزين دائم (S3)"
                description={(
                  <>
                    أوراق البحث وملفات المقرّرات المرفوعة ستُفقد عند كل نشر جديد. دوامها يتطلب
                    ضبط <code>STORAGE_DRIVER=s3</code> مع متغيّرات <bdi>S3_*</bdi> من لوحة
                    البيئة — الخطوات الكاملة في <bdi>docs/deployment.md §7.1</bdi>
                    («خطوات المالك: تخزين رفعات PDF في الإنتاج»).
                  </>
                )}
              />
            )}
          </div>
        )}
      </SheetSection>

      {/* r342 t13: «سجلّ المزامنة» — the whole sync-run feed card is retired
          with the zu-sync system (dropped upstream): GET /owner/system no
          longer ships a `sync` block, so the card had no honest data left.
          The storage, alerts, activity, flags and settings cards below are
          untouched. */}

      {/* Feature Flags — real data */}
      <SheetSection index="02" caption="FEATURE FLAGS" title="أعلام الميزات (Feature Flags)">
        <div className="owner-list-pad">
          {/* 6A10-1: the error branch sits BEFORE the length check — a
              failing flags query must never masquerade as "no flags
              defined" (ruling #14, error ≠ empty; the alerts card above
              follows this order). */}
          {flagsQuery.isPending ? (
            <ListSkeleton rows={3} />
          ) : flagsQuery.isError ? (
            <ErrorState
              message="تعذّر جلب أعلام الميزات"
              error={flagsQuery.error}
              onRetry={() => flagsQuery.refetch()}
            />
          ) : featureFlags.length === 0 ? (
            <EmptyState illustration="empty-list"
              title="لا توجد أعلام مُعرَّفة"
              /* 22-b (4-A7 P2-9): the old copy pointed at "إعدادات النظام"
               * as the creation path — no such affordance exists on this
               * page (the settings editor only edits existing keys), so
               * the empty state names the real state instead of a dead
               * end. r351 A2 (Q3): trimmed to the honest core. */
              description="تُدار مباشرةً من قاعدة بيانات المنصّة."
            />
          ) : (
            <>
              {featureFlags.map((flag) => (
                <ToggleSwitch
                  key={flag.slug}
                  label={flag.name}
                  description={flag.description ?? undefined}
                  checked={flag.enabled}
                  /* r251: the switch REQUESTS the change; the ConfirmDialog
                   * below is the one place that applies it. */
                  onChange={() => setFlagConfirm(flag)}
                  /* r176e (D-03): only THE in-flight row is disabled —
                   * the coarse isPending gate used to freeze every row
                   * while any one toggle was in flight. */
                  disabled={toggleFlag.isPending && toggleFlag.variables?.slug === flag.slug}
                />
              ))}
              {toggleFlag.isError && (
                <div className="form-error" role="alert">
                  <span className="form-error-msg ulara-break">
                    {`تعذّر تحديث العلم «${toggleFlag.variables?.slug ?? ''}». القيمة المعروضة هي آخر حالة محفوظة.`}
                  </span>
                  <button type="button" className="btn ghost sm" onClick={retryFlagToggle}>
                    إعادة المحاولة
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        {/* r165g (truthfulness): the toggles flip the registry row (and
            the audit trail) — nothing else. Repo-wide, no route,
            middleware, or scheduler reads FeatureFlag at runtime, so
            the card must not imply an immediate behavioral effect. */}
        <p className="text-xs text-subtle ulara-break" style={{ marginBlockStart: 'var(--sp-2)' }}>
          تُحفَظ حالة كل علم في قاعدة البيانات وتُوثَّق في سجلّ النشاط — لا تستهلكها
          أيّ بوابة تشغيل بعد، فلا يتغيّر سلوك المنصّة بتغييرها.
        </p>
        {/* r251: change confirmation — the dialog names the flag, the
         * direction (تفعيل/تعطيل), and the honest consequence: the
         * registry row + the audit log are what actually change (the
         * no-runtime-consumer caveat travels with the card above).
         * danger only when DISABLING — matching the direction of harm. */}
        <ConfirmDialog
          open={flagConfirm !== null}
          title={flagConfirm?.enabled ? 'تعطيل الميزة' : 'تفعيل الميزة'}
          confirmLabel={flagConfirm?.enabled ? 'تعطيل الميزة' : 'تفعيل الميزة'}
          danger={flagConfirm?.enabled ?? false}
          message={flagConfirm
            ? flagConfirm.enabled
              ? `هل تريد تعطيل «${flagConfirm.name}»؟ سيُسجَّل الإجراء في سجلّ النشاط، ويمكن إعادته في أي وقت من هذه البطاقة.`
              : `هل تريد تفعيل «${flagConfirm.name}»؟ سيُسجَّل الإجراء في سجلّ النشاط، ويمكن التراجع عنه من هذه البطاقة.`
            : ''}
          onConfirm={() => (flagConfirm ? confirmFlagToggle(flagConfirm) : Promise.resolve())}
          onCancel={() => setFlagConfirm(null)}
        />
      </SheetSection>

      {/* Operational alerts — real data, replacing the fake error log.
          An API failure surfaces as an honest error state, never as
          the "لا توجد تنبيهات" empty state. */}
      <SheetSection index="03" caption="OPERATIONAL ALERTS" title="التنبيهات التشغيلية المفتوحة">
        <div className="owner-list-pad">
          {sys.isPending ? (
            <ListSkeleton rows={3} />
          ) : sys.isError ? (
            <ErrorState
              message="تعذّر جلب التنبيهات التشغيلية"
              error={sys.error}
              onRetry={() => sys.refetch()}
            />
          ) : !sysData || sysData.alerts.open.length === 0 ? (
            <EmptyState illustration="empty-list"
              icon={CheckCircle2}
              title="لا توجد تنبيهات مفتوحة"
              /* r351 A2 (Q3): the "all systems normal" inference
                 retired — the title states the honest fact. */
              description=""
            />
          ) : (
            sysData.alerts.open.map((alert) => (
              <div key={alert.id} className="owner-error-entry">
                {/* 22-b (4-A7 P1-2): a real disclosure <button> (was a
                    click-only div — WCAG 2.1.1). aria-expanded + the
                    rotating chevron reuse the activity feed's
                    .owner-detail-toggle motion language. */}
                <button
                  type="button"
                  className="owner-error-entry-head"
                  aria-expanded={expandedAlert === alert.id}
                  onClick={() => setExpandedAlert(expandedAlert === alert.id ? null : alert.id)}
                >
                  <span className="timestamp ulara-break">{formatDateTimeAr(alert.createdAt)}</span>
                  {/* r431 slice 18: backend title=code — render the Arabic
                      label; the raw code rides data-support-code on this
                      seat (the metadata JSON below stays untouched). */}
                  <span className="message ulara-lc-3 ulara-break" data-support-code={alert.title || undefined}>
                    <Badge color={SEVERITY_COLORS[alert.severity] ?? 'amber'}>
                      {SEVERITY_LABELS[alert.severity] ?? <bdi className="ulara-break">{alert.severity}</bdi>}
                    </Badge>
                    {' · '}
                    {operationalAlertTitleLabel(alert.title)}
                  </span>
                  <Icon icon={ChevronDown} size={16} className="owner-detail-chevron" aria-hidden />
                </button>
                {expandedAlert === alert.id && (
                  <div className="owner-error-entry-stack">
                    <div className="owner-stack-field ulara-break">
                      <strong>الفئة:</strong> {CATEGORY_LABELS[alert.category] ?? <bdi className="ulara-break">{alert.category}</bdi>}
                    </div>
                    <div>{operationalAlertMessageLabel(alert.title, alert.message)}</div>
                    {alert.metadata !== null && (
                      <pre>
                        {JSON.stringify(alert.metadata, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </SheetSection>

      {/* Platform settings — real data. r165g (truthfulness): the
          editor's copy no longer carries an implicit "applies now"
          promise — like the flags above, PlatformSetting rows are
          recorded + audited but no runtime consumer exists yet. */}
      <SheetSection index="04" caption="PLATFORM SETTINGS" title="إعدادات المنصّة">
        <div className="owner-list-pad">
          {/* 6A10-1: same ordering contract as the flags card above —
              error state (with retry) BEFORE the empty state, never a
              failed fetch dressed up as "no settings defined". */}
          {settingsQuery.isPending ? (
            <ListSkeleton rows={3} />
          ) : settingsQuery.isError ? (
            <ErrorState
              message="تعذّر جلب إعدادات المنصّة"
              error={settingsQuery.error}
              onRetry={() => settingsQuery.refetch()}
            />
          ) : settings.length === 0 ? (
            <EmptyState illustration="empty-list"
              title="لا توجد إعدادات مُعرَّفة"
              /* r351 A2 (Q3): trimmed to the honest operative fact. */
              description="تعمل المنصّة بقيمها المبدئية."
            />
          ) : (
            <>
              {settings.map((setting) => (
                <div key={setting.key} className="owner-kv-row">
                  <code className="ulara-break">{setting.key}</code>
                  {/* r299 (a11y): the editor's inputs never carried an
                      accessible name — a screen reader announced a bare
                      text box; the row's code label IS the input's name. */}
                  <input
                    type="text"
                    aria-label={`قيمة الإعداد ${setting.key}`}
                    value={editedSettings[setting.key] ?? setting.value}
                    onChange={(e) => handleSettingChange(setting.key, e.target.value)}
                  />
                </div>
              ))}
              <div className="owner-save-row">
                <button
                  type="button"
                  className="btn primary"
                  onClick={handleSaveSettings}
                  disabled={savingSettings || updateSetting.isPending || Object.keys(editedSettings).length === 0}
                  title={Object.keys(editedSettings).length === 0 && !savingSettings ? 'عدّل قيمة أولاً ثم احفظ' : undefined}
                >
                  <Icon icon={CheckCircle2} size={16} />
                  {savingSettings ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}
                </button>
              </div>
            </>
          )}
        </div>
        {/* r165g: same honest caveat as the flags card — saving here
            writes the registry row, it does not change platform
            behavior. */}
        <p className="text-xs text-subtle ulara-break" style={{ marginBlockStart: 'var(--sp-2)' }}>
          تُحفَظ القيمة في قاعدة البيانات وتُوثَّق في سجلّ النشاط — لا يستهلكها
          مسار تشغيل بعد؛ سلوك المنصّة يبقى بقيمه المضمّنة في الشيفرة.
        </p>
      </SheetSection>
    </div>
  );
}
