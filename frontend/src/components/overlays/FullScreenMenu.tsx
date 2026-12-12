/**
 * FullScreenMenu — r420 P4 (impeccable): the full-screen index of the
 * signed-in shell's routes, one tap from the topbar at every width.
 *
 * Augments (never replaces) the sidebar rail / the phone drawer: the
 * same NAV_BY_ROLE groups the sidebar renders, here as large grouped
 * rows over the whole viewport with a staggered reveal. The shared
 * `useFocusTrap` primitive owns the whole overlay contract — Esc
 * (topmost layer only), Tab cycling with body-leak reclaim, initial
 * focus past the dismiss button, focus return to the trigger, the
 * ref-counted body scroll lock and the overlay-stack registration —
 * so this component adds only presentation: portal, dialog semantics,
 * grouped NavLinks (the sidebar's exact routes) and a close on any
 * navigation while open.
 *
 * Reduced motion is a CSS contract (styles/shell/fullscreen-menu.css):
 * the stagger animation is disabled wholesale and every row lands at
 * final opacity instantly. RTL needs no logic: the rows flow in the
 * document direction and the close seat sits at the inline-end.
 */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { Icon } from '../Icon';
import type { NavGroup } from '../../lib/nav';
import { useFocusTrap } from './useFocusTrap';
import '../../styles/shell/fullscreen-menu.css';

interface FullScreenMenuProps {
  open: boolean;
  onClose: () => void;
  /** The role's nav groups — the sidebar's own data (lib/nav.ts),
   *  passed in by the Topbar so this primitive stays store-free. */
  groups: NavGroup[];
  /** Quiet context line under the title (the caller's role label). */
  contextLine?: string;
  /** Opens the ⌘K palette when supplied (the shell owns its state). */
  onOpenCommandPalette?: () => void;
}

export function FullScreenMenu({
  open,
  onClose,
  groups,
  contextLine,
  onOpenCommandPalette,
}: FullScreenMenuProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap({ open, containerRef: cardRef, closeOnEscape: true, onClose, overlayKind: 'fullscreen-menu' });

  // Any navigation while open closes the menu — a link click closes
  // instantly via its onClick, and a programmatic navigation (guard
  // bounce, palette jump) closes here instead of stranding the trap.
  const location = useLocation();
  const firstPath = useRef(location.pathname);
  useEffect(() => {
    if (firstPath.current === location.pathname) return;
    onClose();
  }, [location.pathname, onClose]);

  if (!open) return null;

  // One running index across all groups — the stagger reads as a
  // single sweep down the index, not a restart per group.
  let rowIndex = -1;

  return createPortal(
    <div
      ref={cardRef}
      className="fsm"
      id="fullscreen-menu"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fsm-title"
      tabIndex={-1}
    >
      <div className="fsm-head">
        <div className="fsm-head-title">
          <h2 id="fsm-title" className="fsm-title">القائمة</h2>
          {contextLine && <p className="fsm-context">{contextLine}</p>}
        </div>
        <button
          type="button"
          className="fsm-close"
          onClick={onClose}
          aria-label="إغلاق القائمة"
          data-close-button
        >
          <Icon icon={X} size={20} />
        </button>
      </div>

      <div className="fsm-body">
        {groups.map((group) => (
          <section key={group.label} className="fsm-group" aria-label={group.label}>
            <h3 className="fsm-group-label">{group.label}</h3>
            <ul className="fsm-list">
              {group.items.map((item) => {
                rowIndex += 1;
                const i = rowIndex;
                return (
                  <li
                    key={item.to}
                    className="fsm-item"
                    style={{ '--fsm-i': i } as React.CSSProperties}
                  >
                    <NavLink
                      to={item.to}
                      className={({ isActive }) => (isActive ? 'fsm-link is-active' : 'fsm-link')}
                      onClick={onClose}
                    >
                      <span className="fsm-link-icon" aria-hidden="true">
                        <Icon icon={item.icon} size={20} />
                      </span>
                      <span className="fsm-link-label">{item.label}</span>
                      {item.badge && (
                        <span className="fsm-link-badge" aria-hidden="true">{item.badge.text}</span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {onOpenCommandPalette && (
        <div className="fsm-foot">
          <button
            type="button"
            className="fsm-search"
            onClick={() => { onClose(); onOpenCommandPalette(); }}
          >
            <Icon icon={Search} size={18} />
            البحث والأوامر
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
