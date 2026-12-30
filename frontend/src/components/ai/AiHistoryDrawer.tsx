/**
 * AiHistoryDrawer — the narrow-screen seat of the conversation list:
 * a modal side sheet (focus trapped, Escape and backdrop close).
 */
import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Icon } from '../Icon';
import { useFocusTrap } from '../overlays/useFocusTrap';

export function AiHistoryDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useFocusTrap({ open, containerRef: ref, closeOnEscape: true, onClose, overlayKind: 'modal' });
  if (!open) return null;
  return createPortal(
    <div
      className="ai-drawer-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={ref} className="ai-drawer" role="dialog" aria-modal="true" aria-label="سجلّ المحادثات">
        <button type="button" className="btn ghost sm ai-drawer-close" onClick={onClose}>
          <Icon icon={X} size={16} />
          إغلاق
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}
