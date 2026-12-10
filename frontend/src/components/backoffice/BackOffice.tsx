/* ═══════════════════════════════════════════════════════════════════
   r404 · W4 — BACK-OFFICE GRAMMAR (the ONE system).
   ─────────────────────────────────────────────────────────────────────
   The shared machinery the back-office tables, filters and forms ride:

     useSheetSelection — the row-selection store (id-keyed, prunes
       removed rows so a page change can never carry a ghost).
     BulkBar           — the sliding bulk-actions bar DataSheet renders
       while ≥1 row is selected (LIFE snappy in, aria-live count).
     FilterChip        — the composed filter chip (label + rolling
       count), for NEW chip rows.
     AnimCount         — the rolling numeric count: a keyed remount so
       a value change plays ONE slide-up settle (LIFE lively), reduced
       motion renders the value still.

   The visual register lives in styles/r404/app-back.css (imported by
   AppShell after app-shell.css — the W4 layer of the shell cascade).

   Honesty laws kept from the r359 DataSheet: every count is a REAL
   number the page computed; selection keys are page-authored ids
   (never array positions) so filtering/reordering can never select
   the wrong row; no fake server verbs — the bar's actions are the
   page's own handlers.
   ═══════════════════════════════════════════════════════════════════ */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, Download, X } from 'lucide-react';
import { Icon } from '../Icon';
import { countAr } from '../../lib/format';
import { formatNum } from '../../utils/numbers';

/* ── useSheetSelection ──────────────────────────────────────────── */

export interface SheetSelectionApi {
  selected: ReadonlySet<string>;
  /** Is this row's key currently selected. */
  has: (key: string) => boolean;
  toggle: (key: string, checked: boolean) => void;
  /** Select all visible keys / clear back to none (the select-all seat). */
  toggleAll: (keys: string[], checked: boolean) => void;
  clear: () => void;
  count: number;
}

/** Prune-on-render selection: keys whose rows left the dataset are
 *  dropped (the page flips, the filter narrows — ghosts never ride
 *  the bulk bar). keyOf MUST be stable across renders for the same
 *  row (an id, not an index). */
export function useSheetSelection<Row>(
  rows: Row[],
  keyOf: (row: Row, index: number) => string,
): SheetSelectionApi {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const keys = useMemo(() => rows.map((r, i) => keyOf(r, i)), [rows, keyOf]);

  useEffect(() => {
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const live = new Set(keys);
      const next = new Set<string>();
      for (const k of prev) if (live.has(k)) next.add(k);
      return next.size === prev.size ? prev : next;
    });
  }, [keys]);

  const toggle = useCallback((key: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const toggleAll = useCallback((allKeys: string[], checked: boolean) => {
    setSelected((prev) => {
      if (!checked) {
        const next = new Set(prev);
        for (const k of allKeys) next.delete(k);
        return next;
      }
      const next = new Set(prev);
      for (const k of allKeys) next.add(k);
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);
  const has = useCallback((key: string) => selected.has(key), [selected]);

  return { selected, has, toggle, toggleAll, clear, count: selected.size };
}

/* ── BulkBar — the sliding bulk-actions bar ─────────────────────── */

export function BulkBar({
  count,
  children,
  onClear,
  clearLabel = 'إزالة التحديد',
  exportLabel,
  onExport,
}: {
  /** Selected row count — 0 hides the bar. */
  count: number;
  /** The page's own bulk actions (buttons on the head rule). */
  children?: ReactNode;
  onClear: () => void;
  clearLabel?: string;
  /** Server/client CSV export of the selection (the roster's ONE verb). */
  exportLabel?: string;
  onExport?: () => void;
}) {
  if (count === 0) return null;
  const unit = countAr(count, ['صف واحد محدد', 'صفان محددان', 'صفوف محددة', 'صفاً محدداً']);
  return (
    <div className="r404-bulkbar" role="toolbar" aria-label="الإجراءات على الصفوف المحددة">
      <span className="r404-bulkbar-count" role="status" aria-live="polite" key={count}>
        <span className="r404-bulkbar-badge" aria-hidden="true">{formatNum(count)}</span>
        {unit}
      </span>
      {children}
      {onExport && (
        <button type="button" className="btn ghost sm" onClick={onExport}>
          <Icon icon={Download} size={16} aria-hidden="true" />
          {exportLabel ?? 'تصدير المحدد CSV'}
        </button>
      )}
      <button type="button" className="btn ghost sm" onClick={onClear}>
        <Icon icon={X} size={16} aria-hidden="true" />
        {clearLabel}
      </button>
    </div>
  );
}

/* ── AnimCount — the rolling chip count ─────────────────────────── */

/** A keyed remount per value: the digit block plays ONE slide-up
 *  settle on the lively spring (app-back.css §3). Reduced motion
 *  renders the value still (the CSS twin kills the keyframe). */
export function AnimCount({ value, className }: { value: number; className?: string }) {
  if (!Number.isFinite(value)) return null;
  return (
    <span key={value} className={['bo-count', className].filter(Boolean).join(' ')}>
      {formatNum(value)}
    </span>
  );
}

/* ── FilterChip — the composed filter chip (NEW chip rows) ──────── */

export function FilterChip({
  label,
  count,
  active,
  onClick,
  disabled,
}: {
  label: ReactNode;
  /** The honest live count riding the chip (hidden when undefined). */
  count?: number;
  active?: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="filter-pill"
      aria-pressed={active ? 'true' : 'false'}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
      {count !== undefined && <AnimCount value={count} className="filter-pill-count" />}
    </button>
  );
}

/* ── the selection checkbox seat (DataSheet's leading column) ───── */

export function RowCheck({
  checked,
  indeterminate,
  label,
  onChange,
}: {
  checked: boolean;
  indeterminate?: boolean;
  /** The accessible name — the row's own identity, never «صف». */
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <span className="r404-rowcheck">
      <input
        type="checkbox"
        className="r404-check"
        checked={checked}
        aria-checked={indeterminate ? 'mixed' : undefined}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
      />
      <span className="r404-check-mark" aria-hidden="true">
        <Icon icon={Check} size={13} />
      </span>
    </span>
  );
}

/** The exact CSV line-maker (escaping + BOM) the roster bulk bars
 *  share — one implementation, no per-page hand-rolling. */
export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))];
  return `\uFEFF${lines.join('\n')}`;
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
