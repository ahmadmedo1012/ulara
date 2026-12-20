/**
 * FeedbackInboxPage — r323 B3.6 — the registrar/owner feedback inbox.
 *
 * Every «أبلغ عن مشكلة / اقتراح» the pilot files lands here with its
 * context (route, role, browser, console ring, optional screenshot)
 * and the status grammar works the row: open → triage → fixed |
 * dismissed (terminal — the backend owns the transition verdict).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, MessageSquarePlus, RefreshCw, Smartphone } from 'lucide-react';
/* The patterns PageHeader — breadcrumbs brow + meta, the owner pages' seat.
 * R359 (W2-e): the inbox rides the sheet grammar — the KpiBand counts
 * + the two framed sections (the Card died; each section names its
 * register with its Latin classification). */
import { PageHeader, KpiBand, SheetSection } from '../../components/patterns';
import { Pill } from '../../components/primitives';
import { EmptyState, ErrorState, Skeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { useFeedbackInbox, useFeedbackStatus, useClientErrors, useClientErrorReview, type FeedbackRow, type ClientErrorRow } from '../../hooks/resources/feedback';
import { formatDate, formatNum } from '../../utils/numbers';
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

function FeedbackRowCard({ row }: { row: FeedbackRow }) {
  const status = useFeedbackStatus();
  const [showConsole, setShowConsole] = useState(false);
  return (
    <article className="fb-row">
      <div className="fb-row-head">
        <span className="fb-chip" data-kind={row.kind}>{KIND_LABELS[row.kind]}</span>
        <span className="fb-chip" data-status={row.status}>{STATUS_LABELS[row.status]}</span>
        {row.route && <span className="fb-row-route ulara-break" dir="ltr">{row.route}</span>}
        <span className="fb-row-user ulara-break">
          {row.user ? `${row.user.firstName} ${row.user.lastName} · ${row.user.role} · ` : ''}
          {formatDate(row.createdAt, { day: 'numeric', month: 'short' })}
        </span>
      </div>
      <p className="fb-row-note ulara-lc-3 ulara-break">{row.note}</p>
      {row.screenshot && <img className="fb-shot" src={row.screenshot} alt="لقطة من مُبلِّغ" loading="lazy" />}
      {(row.console?.length ?? 0) > 0 && (
        <>
          <button type="button" className="btn ghost sm" onClick={() => setShowConsole((v) => !v)}>
            أخطاء لوحة التطوير ({formatNum(row.console!.length)})
          </button>
          {showConsole && (
            <pre className="fb-console" dir="ltr">
              {row.console!.map((c) => `[${new Date(c.t).toISOString()}] ${c.text}`).join('\n')}
            </pre>
          )}
        </>
      )}
      {NEXT_STATUSES[row.status].length > 0 && (
        <div className="fb-status-actions">
          {NEXT_STATUSES[row.status].map((s) => (
            <button
              key={s}
              type="button"
              className="btn ghost sm"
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
  js_error: 'خطأ JS',
  unhandled_rejection: 'وعد مرفوض',
  api_error: 'خطأ API',
  render: 'خطأ عرض',
};

function ClientErrorCard({ row }: { row: ClientErrorRow }) {
  const review = useClientErrorReview();
  const [showStack, setShowStack] = useState(false);
  const crumbs = row.breadcrumbs?.rows ?? [];
  return (
    <article className="fb-row" data-reviewed={row.reviewedAt ? 'yes' : 'no'}>
      <div className="fb-row-head">
        <span className="fb-chip" data-kind={row.kind === 'crash' ? 'BUG' : 'IDEA'}>{ERROR_KIND_LABELS[row.kind]}</span>
        {row.reviewedAt ? (
          <span className="fb-chip" data-status="fixed">مُراجَع</span>
        ) : (
          <span className="fb-chip" data-status="open">جديد</span>
        )}
        {row.route && <span className="fb-row-route ulara-break" dir="ltr">{row.route}</span>}
        <span className="fb-row-user" dir="auto">
          {row.user ? `${row.user.firstName} ${row.user.lastName} · ` : 'مجهول · '}
          {row.deviceModel ?? 'جهاز غير معروف'}
          {row.osName ? ` · ${row.osName} ${row.osVersion ?? ''}` : ''}
          {row.appVersion ? ` · إصدار ${row.appVersion}` : ''} · {formatDate(row.createdAt, { day: 'numeric', month: 'short' })}
        </span>
      </div>
      {/* the crash message is a DIAGNOSTIC transcript — a real error string
          ("Cannot read properties of undefined…") belongs on this surface,
          so the number census reads past it (data-diagnostic). */}
      <p className="fb-row-note ulara-lc-3 ulara-break" dir="auto" data-diagnostic>{row.message}</p>
      <div className="fb-status-actions">
        <button type="button" className="btn ghost sm" onClick={() => setShowStack((v) => !v)}>
          {showStack ? 'إخفاء التفاصيل' : 'التفاصيل'}
        </button>
        <button
          type="button"
          className="btn ghost sm"
          disabled={review.isPending}
          onClick={() => review.mutate({ id: row.id })}
        >
          {row.reviewedAt ? 'إرجاع كجديد' : 'علّم كمراجَع'}
        </button>
      </div>
      {showStack && (
        <>
          {row.stack && (
            <pre className="fb-console" dir="ltr">
              {row.stack}
            </pre>
          )}
          {crumbs.length > 0 && (
            <pre className="fb-console" dir="ltr">
              {crumbs.join('\n')}
            </pre>
          )}
          {row.updateId && (
            <p className="fb-row-user" dir="ltr">
              update {row.updateId.slice(0, 8)} · runtime {row.runtimeVersion ?? '—'}
            </p>
          )}
        </>
      )}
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

export default function FeedbackInboxPage() {
  const [status, setStatus] = useState<FeedbackRow['status'] | null>(null);
  const [page, setPage] = useState(1);
  const inbox = useFeedbackInbox(page, status);
  const rows = (inbox.data as { data?: FeedbackRow[] } | undefined)?.data ?? [];
  const meta = (inbox.data as { meta?: { total: number; totalPages: number; page: number } } | undefined)?.meta;
  const [errFilter, setErrFilter] = useState<'no' | 'yes' | 'all'>('no');
  const [errPage, setErrPage] = useState(1);
  const errors = useClientErrors(errPage, errFilter);
  const errRows = (errors.data as { data?: ClientErrorRow[] } | undefined)?.data ?? [];
  const errMeta = (errors.data as { meta?: { total: number; totalPages: number; page: number; unreviewed: number } } | undefined)?.meta;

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
            label: 'أخطاء الجوّال غير المراجَعة',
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
            onChange={(value) => { setStatus(value); setPage(1); }}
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
            {rows.map((row) => (
              <FeedbackRowCard key={row.id} row={row} />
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
            onPage={setPage}
          />
        )}

        <p className="inv-note ulara-break">
          <Icon icon={MessageSquarePlus} size={16} /> الودجت العائم على كل شاشة مسجّل الدخول هو مصدر هذه التقارير.
        </p>
      </SheetSection>

      <SheetSection index="02" caption="CLIENT ERRORS" title="أخطاء تطبيق الجوّال">
        <p className="fb-lead text-sm text-muted ulara-break">
          {errMeta
            ? `${formatNum(errMeta.unreviewed)} خطأً غير مراجَع. تصل تلقائيًا من التطبيق عند حدوث انهيار أو خلل.`
            : 'تقارير الأعطال التي يرسلها تطبيق الجوّال تلقائيًا مع مسارها وجهازها وإصدارها.'}
        </p>
        <div className="fb-filterbar">
          <InboxFilters
            label="تصفية أخطاء الجوّال بحسب المراجعة"
            options={ERROR_FILTERS}
            selected={errFilter}
            onChange={(value) => { setErrFilter(value); setErrPage(1); }}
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
            title="لا أخطاء تطبيق هنا"
            description="عندما ينهار التطبيق أو يتعثّر، يصل التقرير هنا تلقائيًا. لا يحتاج المستخدم شيئًا."
          />
        ) : (
          <div className="fb-inbox">
            {errRows.map((row) => (
              <ClientErrorCard key={row.id} row={row} />
            ))}
          </div>
        )}

        {errMeta && errMeta.totalPages > 1 && (
          <TablePaginationFooter
            page={errMeta.page}
            totalPages={errMeta.totalPages}
            total={errMeta.total}
            unit={ERROR_UNIT}
            onPage={setErrPage}
          />
        )}
      </SheetSection>
    </div>
  );
}
