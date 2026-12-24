/**
 * FeedbackInboxPage — r323 B3.6 — the registrar/owner feedback inbox.
 *
 * Every «أبلغ عن مشكلة / اقتراح» the pilot files lands here with its
 * context (route, role, browser, console ring, optional screenshot)
 * and the status grammar works the row: open → triage → fixed |
 * dismissed (terminal — the backend owns the transition verdict).
 */
import { Link, useSearchParams } from 'react-router-dom';
import { Inbox, MessageSquarePlus, RefreshCw, Smartphone } from 'lucide-react';
/* The patterns PageHeader — breadcrumbs brow + meta, the owner pages' seat.
 * R359 (W2-e): the inbox rides the sheet grammar — the KpiBand counts
 * + the two framed sections (the Card died; each section names its
 * register with its Latin classification). */
import { PageHeader, KpiBand, SheetSection } from '../../components/patterns';
import { Pill } from '../../components/primitives';
import { EmptyState, ErrorState, Skeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { EvidenceDisclosure, EvidenceText } from '../../components/owner/OperationalEvidence';
import { useFeedbackInbox, useFeedbackStatus, useClientErrors, useClientErrorReview, type FeedbackRow, type ClientErrorRow } from '../../hooks/resources/feedback';
import { formatDate, formatNum } from '../../utils/numbers';
import { formatDateTimeAr } from '../../lib/format';
import { toast } from '../../lib/toast';
/* r365 (8-a): both paginated feeds ride the canonical windowed footer
 * (TablePaginationFooter — the .table-pagination grammar every other
 * paginated surface renders) replacing the hand-rolled prev/next row;
 * a leaf admin module, so the lazy owner chunk pulls no page code. */
import { TablePaginationFooter } from '../admin/TablePaginationFooter';
// This route is loaded directly, not through the OwnerPages barrel.
import '../../styles/owner.css';
import '../../styles/owner/feedback-inbox.css';

const STATUS_LABELS: Record<FeedbackRow['status'], string> = {
  open: 'مفتوح',
  triage: 'قيد المراجعة',
  fixed: 'أُصلح',
  dismissed: 'مُستبعد',
};

const KIND_LABELS: Record<FeedbackRow['kind'], string> = {
  BUG: 'مشكلة',
  IDEA: 'اقتراح',
};

/* r365 (8-a): the counted nouns the two pagination footers read —
 * countAr's [one, two, few, many] forms, like every sibling footer. */
const REPORT_UNIT: [string, string, string, string] = ['تقرير واحد', 'تقريران', 'تقارير', 'تقريرًا'];
const ERROR_UNIT: [string, string, string, string] = ['خطأ واحد', 'خطآن', 'أخطاء', 'خطأً'];

/** Shape-matched pending mirror (r365 8-a): the .fb-row anatomy the
 *  resolved list will occupy — chip pair + meta head, note lines —
 *  replacing the full-width bare Skeleton block. */
function InboxRowSkeleton() {
  return (
    <div className="fb-row" aria-hidden="true">
      <div className="fb-row-head">
        <Skeleton width={54} height={20} rounded="var(--r-full)" />
        <Skeleton width={70} height={20} rounded="var(--r-full)" />
        <Skeleton width="38%" height={13} />
      </div>
      <Skeleton width="92%" height={12} />
      <Skeleton width="54%" height={12} />
    </div>
  );
}

/** The transitions the inbox offers per current status — mirrors the
 *  backend's core.ts grammar (open → triage|fixed|dismissed, triage →
 *  fixed|dismissed, terminal states offer nothing). */
const NEXT_STATUSES: Record<FeedbackRow['status'], FeedbackRow['status'][]> = {
  open: ['triage', 'fixed', 'dismissed'],
  triage: ['fixed', 'dismissed'],
  fixed: [],
  dismissed: [],
};

function rowContext(kind: string, ordinal: number, date: string): string {
  return `${kind} ${formatNum(ordinal)}، ${formatDateTimeAr(date)}`;
}

function consoleTimestamp(value: number): string {
  const stamp = new Date(value);
  return Number.isNaN(stamp.getTime()) ? String(value) : stamp.toISOString();
}

function FeedbackRowCard({ row, ordinal }: { row: FeedbackRow; ordinal: number }) {
  const status = useFeedbackStatus(() => {
    toast.error('تغيّرت حالة التقرير قبل حفظ الإجراء. تحقّق من حالته الحالية.');
  });
  const context = rowContext(KIND_LABELS[row.kind], ordinal, row.createdAt);
  // Match the upload contract. Older or unexpected values remain in storage,
  // but never cause an outbound fetch or a non-image document to be opened.
  const screenshot = row.screenshot && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(row.screenshot)
    ? row.screenshot : null;
  return (
    <article className="fb-row" aria-label={context}>
      <div className="fb-row-head">
        <span className="fb-chip" data-kind={row.kind}>{KIND_LABELS[row.kind]}</span>
        <span className="fb-chip" data-status={row.status}>{STATUS_LABELS[row.status]}</span>
        {row.route && <bdi className="fb-row-route ulara-break" dir="ltr">{row.route}</bdi>}
        <span className="fb-row-user ulara-break">
          {row.user && <><bdi>{row.user.firstName} {row.user.lastName}</bdi> · </>}
          <time dateTime={row.createdAt}>{formatDate(row.createdAt, { day: 'numeric', month: 'short' })}</time>
        </span>
      </div>
      <p className="fb-row-note fb-report-preview ulara-lc-3 ulara-break" dir="auto">{row.note}</p>
      <EvidenceDisclosure label="عرض التقرير الكامل" context={context}>
        <EvidenceText label="نص التقرير كما أُرسل" prose>{row.note}</EvidenceText>
        {screenshot ? (
          <img className="fb-shot" src={screenshot} alt="لقطة من مُبلِّغ" loading="lazy" />
        ) : row.screenshot ? (
          <p className="fb-row-note">لا يمكن عرض صيغة الصورة المرفقة.</p>
        ) : null}
        {row.userAgent && <EvidenceText label="بيانات المتصفح">{row.userAgent}</EvidenceText>}
        {row.console && row.console.length > 0 && (
          <EvidenceText label="سجلّ لوحة التطوير">
            {row.console.map((c) => `[${consoleTimestamp(c.t)}] ${c.text}`).join('\n')}
          </EvidenceText>
        )}
      </EvidenceDisclosure>
      {NEXT_STATUSES[row.status].length > 0 && (
        <div className="fb-status-actions">
          {NEXT_STATUSES[row.status].map((s) => (
            <button
              key={s}
              type="button"
              className="btn ghost sm"
              aria-label={`${STATUS_LABELS[s]}، ${context}`}
              disabled={status.isPending}
              onClick={() => status.mutate({ id: row.id, status: s })}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

const FILTERS: { value: FeedbackRow['status'] | null; label: string }[] = [
  { value: null, label: 'الكل' },
  { value: 'open', label: 'مفتوح' },
  { value: 'triage', label: 'قيد المراجعة' },
  { value: 'fixed', label: 'أُصلح' },
  { value: 'dismissed', label: 'مُستبعد' },
];

const ERROR_KIND_LABELS: Record<ClientErrorRow['kind'], string> = {
  crash: 'انهيار',
  js_error: 'خطأ في التطبيق',
  unhandled_rejection: 'عملية غير مكتملة',
  api_error: 'خطأ في طلب الخدمة',
  render: 'خطأ في عرض الشاشة',
};

// Match the structured machine prefix emitted by native sessionDiagnostics
// only in the api_error channel. The client report describes an event, not
// a verified incident or a server-assigned severity.
function clientDiagnosticTitle(row: ClientErrorRow): string | null {
  if (row.kind !== 'api_error') return null;
  const match = /^(SESSION_LOGOUT|SESSION_KEPT|SESSION_HYDRATE|QUEUE_DIAGNOSTIC) reason=([a-z_0-9]+)(?: status=\d+)?(?: count=\d+)?(?: source=[a-z_0-9-]+)?$/.exec(row.message);
  switch (match?.[1]) {
    case 'SESSION_LOGOUT': return match[2] === 'user_initiated' ? 'تسجيل خروج بطلب المستخدم' : 'انتهاء الجلسة';
    case 'SESSION_KEPT': return 'تعذّر التحقّق من الجلسة مؤقتًا؛ لم يُسجَّل خروج';
    case 'SESSION_HYDRATE': return 'حدث أثناء استعادة الجلسة';
    case 'QUEUE_DIAGNOSTIC': return 'سجلّ تشخيص قائمة العمليات المؤجّلة';
    default: return null;
  }
}

function ClientErrorCard({ row, ordinal }: { row: ClientErrorRow; ordinal: number }) {
  const review = useClientErrorReview();
  const crumbs = row.breadcrumbs?.rows ?? [];
  const diagnosticTitle = clientDiagnosticTitle(row);
  const kindLabel = diagnosticTitle ? 'حدث تشخيصي' : ERROR_KIND_LABELS[row.kind];
  const context = rowContext(kindLabel, ordinal, row.createdAt);
  const reviewLabel = row.reviewedAt ? 'إرجاع كجديد' : 'علّم كمراجَع';
  return (
    <article className="fb-row" data-reviewed={row.reviewedAt ? 'yes' : 'no'} aria-label={context}>
      <div className="fb-row-head">
        <span className="fb-chip" data-kind={!diagnosticTitle && row.kind === 'crash' ? 'BUG' : undefined}>{kindLabel}</span>
        <span className="fb-chip" data-status={row.reviewedAt ? 'fixed' : 'open'}>{row.reviewedAt ? 'مُراجَع' : 'جديد'}</span>
        {row.route && <bdi className="fb-row-route ulara-break" dir="ltr">{row.route}</bdi>}
        <span className="fb-row-user ulara-break">
          {row.user ? <bdi>{row.user.firstName} {row.user.lastName}</bdi> : 'مجهول'} ·{' '}
          <bdi>{row.deviceModel ?? 'جهاز غير معروف'}</bdi>
          {row.osName && <> · <bdi>{row.osName} {row.osVersion ?? ''}</bdi></>}
          {row.appVersion && <> · إصدار <bdi>{row.appVersion}</bdi></>} ·{' '}
          <time dateTime={row.createdAt}>{formatDate(row.createdAt, { day: 'numeric', month: 'short' })}</time>
        </span>
      </div>
      <p className="fb-row-note ulara-lc-3 ulara-break" dir="auto" data-diagnostic={!diagnosticTitle || undefined}>
        {diagnosticTitle ?? row.message}
      </p>
      <EvidenceDisclosure label="عرض التفاصيل التقنية" context={context}>
        <EvidenceText label="الرسالة الأصلية">{row.message}</EvidenceText>
        {row.stack && <EvidenceText label="تتبّع الخطأ">{row.stack}</EvidenceText>}
        {crumbs.length > 0 && <EvidenceText label="تسلسل الأحداث">{crumbs.join('\n')}</EvidenceText>}
        {(row.updateId || row.runtimeVersion) && (
          <EvidenceText label="معرّف التحديث وإصدار التشغيل">
            {JSON.stringify({ updateId: row.updateId, runtimeVersion: row.runtimeVersion }, null, 2)}
          </EvidenceText>
        )}
      </EvidenceDisclosure>
      <div className="fb-status-actions">
        <button
          type="button"
          className="btn ghost sm"
          aria-label={`${reviewLabel}، ${context}`}
          disabled={review.isPending}
          onClick={() => review.mutate({ id: row.id, reviewed: row.reviewedAt === null })}
        >
          {reviewLabel}
        </button>
      </div>
    </article>
  );
}

const ERROR_FILTERS: { value: 'no' | 'yes' | 'all'; label: string }[] = [
  { value: 'no', label: 'الجديدة' },
  { value: 'yes', label: 'المُراجَعة' },
  { value: 'all', label: 'الكل' },
];

function InboxFilters<T extends string | null>({ label, options, selected, onChange }: {
  label: string;
  options: { value: T; label: string }[];
  selected: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="fb-filter-group" role="group" aria-label={label}>
      {options.map((option) => (
        <Pill key={option.label} on={selected === option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </Pill>
      ))}
    </div>
  );
}

type InboxParam = 'reportStatus' | 'reportPage' | 'mobileReviewed' | 'mobilePage';

function readInboxPage(raw: string | null): number {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return 1;
  const page = Number(raw);
  return Number.isSafeInteger(page) ? page : 1;
}

export default function FeedbackInboxPage() {
  const [params, setParams] = useSearchParams();
  const status = FILTERS.find(({ value }) => value === params.get('reportStatus'))?.value ?? null;
  const page = readInboxPage(params.get('reportPage'));
  const inbox = useFeedbackInbox(page, status);
  const rows = (inbox.data as { data?: FeedbackRow[] } | undefined)?.data ?? [];
  const meta = (inbox.data as { meta?: { total: number; totalPages: number; page: number } } | undefined)?.meta;
  const errFilter = ERROR_FILTERS.find(({ value }) => value === params.get('mobileReviewed'))?.value ?? 'no';
  const errPage = readInboxPage(params.get('mobilePage'));
  const errors = useClientErrors(errPage, errFilter);
  const errRows = (errors.data as { data?: ClientErrorRow[] } | undefined)?.data ?? [];
  const errMeta = (errors.data as { meta?: { total: number; totalPages: number; page: number; unreviewed: number } } | undefined)?.meta;

  // Keep the current inbox view in this history entry, without adding Back stops.
  const updateView = (changes: Partial<Record<InboxParam, string | null>>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value == null) next.delete(key);
      else next.set(key, value);
    }
    if (next.toString() !== params.toString()) {
      setParams(next, { replace: true, state: { preserveScrollOnReplace: true } });
    }
  };

  return (
    /* r365 (8-a): the ds page-root marker joins the owner family — the
       KpiBand/SheetSection surfaces key off the scoped .r305ao sheet. */
    <div className="page r305ao">
      <PageHeader icon={Inbox}
        title="صندوق التغذية الراجعة"
        description="كل «أبلغ عن مشكلة / اقتراح» وصل من مستخدمي المنصّة. مع سياقه الكامل."
        eyebrow="المنصّة · التشغيل"
        /* R341 D11: the [12] nav-order gutter numeral (OWNER_NAV
         * register — the D10 quality precedent). */
        actions={
          <>
            {/* D11 (D8/D10 header-CTA precedent): the audit feed that
             * records every status move this inbox makes (primary)
             * rides beside the refresh (ghost). */}
            <Link to="/owner/activity" className="btn accent sm">سجلّ النشاط</Link>
            <button type="button" className="btn ghost sm" onClick={() => void inbox.refetch()}>
              <Icon icon={RefreshCw} size={16} /> تحديث
            </button>
          </>
        }
      />

      {/* R359 (W2-e) — the inbox's KPI band: the real counts from the
          two feeds' meta blocks; honest-empty ('—') while pending or
          failed (never a fake zero). */}
      <KpiBand
        items={[
          {
            index: '01',
            caption: 'REPORTS',
            label: status === null ? 'التقارير الواردة' : 'تقارير الحالة المختارة',
            value: meta?.total ?? 0,
            empty: meta == null,
          },
          {
            index: '02',
            caption: 'CLIENT ERRORS',
            label: 'تقارير الجوّال غير المراجَعة',
            value: errMeta?.unreviewed ?? 0,
            empty: errMeta == null,
          },
        ]}
      />

      <SheetSection index="01" caption="REPORTS" title="التقارير">
        <p className="fb-lead text-sm text-muted ulara-break">
          الحالة تتحرّك باتجاه واحد: مفتوح → قيد المراجعة → أُصلح أو مُستبعد.
        </p>
        <div className="fb-filterbar">
          <InboxFilters
            label="تصفية التقارير بحسب الحالة"
            options={FILTERS}
            selected={status}
            onChange={(value) => updateView({ reportStatus: value, reportPage: null })}
          />
        </div>

        {inbox.isPending ? (
          <>{[0, 1, 2].map((i) => <InboxRowSkeleton key={i} />)}</>
        ) : inbox.isError ? (
          <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="لا تقارير هنا"
            description="عندما يرسل مستخدم «أبلغ عن مشكلة / اقتراح» يظهر تقريره في هذا الصندوق بسياقه الكامل."
          />
        ) : (
          <div className="fb-inbox">
            {rows.map((row, index) => (
              <FeedbackRowCard key={row.id} row={row} ordinal={index + 1} />
            ))}
          </div>
        )}

        {/* r365 (8-a): the windowed .table-pagination footer — the count
            line + bounded page list + RTL chevrons, the users/Activity
            register (the hand-rolled prev/next row died). */}
        {meta && meta.totalPages > 1 && (
          <TablePaginationFooter
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            unit={REPORT_UNIT}
            onPage={(value) => updateView({ reportPage: value === 1 ? null : String(value) })}
          />
        )}

        <p className="inv-note ulara-break">
          <Icon icon={MessageSquarePlus} size={16} /> الودجت العائم على كل شاشة مسجّل الدخول هو مصدر هذه التقارير.
        </p>
      </SheetSection>

      <SheetSection index="02" caption="CLIENT ERRORS" title="أخطاء تطبيق الجوّال">
        <p className="fb-lead text-sm text-muted ulara-break">
          {errMeta
            ? `غير المراجَع: ${formatNum(errMeta.unreviewed)}. يشمل أعطال التطبيق وأحداث التشخيص مثل استعادة الجلسة.`
            : 'يرسل تطبيق الجوّال تلقائيًا تقارير الأعطال وأحداث التشخيص مع معلومات الجهاز والإصدار.'}
        </p>
        <div className="fb-filterbar">
          <InboxFilters
            label="تصفية أخطاء الجوّال بحسب المراجعة"
            options={ERROR_FILTERS}
            selected={errFilter}
            onChange={(value) => updateView({ mobileReviewed: value === 'no' ? null : value, mobilePage: null })}
          />
          <button type="button" className="btn ghost sm" onClick={() => void errors.refetch()}>
            <Icon icon={RefreshCw} size={16} /> تحديث
          </button>
        </div>

        {errors.isPending ? (
          <>{[0, 1, 2].map((i) => <InboxRowSkeleton key={i} />)}</>
        ) : errors.isError ? (
          <ErrorState error={errors.error} onRetry={() => void errors.refetch()} />
        ) : errRows.length === 0 ? (
          <EmptyState
            icon={Smartphone}
            title="لا تقارير جوّال هنا"
            description="تظهر هنا تقارير الأعطال وأحداث التشخيص الواردة من تطبيق الجوّال وفق المرشّح المختار."
          />
        ) : (
          <div className="fb-inbox">
            {errRows.map((row, index) => (
              <ClientErrorCard key={row.id} row={row} ordinal={index + 1} />
            ))}
          </div>
        )}

        {errMeta && errMeta.totalPages > 1 && (
          <TablePaginationFooter
            page={errMeta.page}
            totalPages={errMeta.totalPages}
            total={errMeta.total}
            unit={ERROR_UNIT}
            onPage={(value) => updateView({ mobilePage: value === 1 ? null : String(value) })}
          />
        )}
      </SheetSection>
    </div>
  );
}
