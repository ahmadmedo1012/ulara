/**
 * PrintDocHost — the print pipeline for the r395 paper kit.
 *
 * Renders the document into a portal on <body> (OUTSIDE #root, so
 * print CSS can hide the app and show ONLY the paper). On screen the
 * host is a dimmed preview overlay with a toolbar; in @media print
 * the toolbar and the whole app step aside and the paper fills the
 * sheet. `body.ulara-print-doc-open` is the state seat — set by
 * openPrintDoc(), cleared by closePrintDoc() and by the browser's
 * afterprint event (so a dialog cancel never wedges the page).
 *
 * The global print contract (chrome hiding, dark→light lock, effect
 * freeze) stays polish.css v22's; this sheet only adds the
 * document-specific seats in styles/paper/print-docs.css.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer } from 'lucide-react';
import { Icon } from '../Icon';
import '../../styles/paper/print-docs.css';

export const PRINT_DOC_BODY_CLASS = 'ulara-print-doc-open';

export function openPrintDoc(): void {
  document.body.classList.add(PRINT_DOC_BODY_CLASS);
}

export function closePrintDoc(): void {
  document.body.classList.remove(PRINT_DOC_BODY_CLASS);
}

/**
 * usePrintDoc — open/preview state + the print/close handlers.
 * afterprint is the source of truth for closing: both the user's
 * print dialog confirm AND cancel fire it.
 */
export function usePrintDoc(): {
  open: boolean;
  show: () => void;
  close: () => void;
  print: () => void;
} {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => {
    openPrintDoc();
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    closePrintDoc();
    setOpen(false);
  }, []);
  const print = useCallback(() => {
    // one frame so the paper is laid out before the dialog opens
    requestAnimationFrame(() => window.print());
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onAfter = () => close();
    window.addEventListener('afterprint', onAfter);
    return () => window.removeEventListener('afterprint', onAfter);
  }, [open, close]);
  useEffect(() => close, [close]);
  return { open, show, close, print };
}

/**
 * PrintDocHost — the portal wrapper. Screen: a dimmed preview with a
 * calm toolbar (print / close). Print: the paper alone.
 */
export function PrintDocHost({
  open,
  onClose,
  onPrint,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onPrint: () => void;
  /** The document's Arabic name (toolbar title + a11y). */
  label: string;
  children: ReactNode;
}): JSX.Element | null {
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="print-doc-host" role="dialog" aria-modal="true" aria-label={label}>
      <div className="print-doc-toolbar">
        <span className="print-doc-toolbar-title">{label}</span>
        <span className="print-doc-toolbar-actions">
          <button type="button" className="btn ghost print-doc-btn" onClick={onPrint}>
            <Icon icon={Printer} size={16} />
            طباعة
          </button>
          <button type="button" className="btn ghost print-doc-btn" onClick={onClose} aria-label="إغلاق المعاينة">
            <Icon icon={X} size={16} />
            إغلاق
          </button>
        </span>
      </div>
      <div className="print-doc-scroll">{children}</div>
    </div>,
    document.body,
  );
}
