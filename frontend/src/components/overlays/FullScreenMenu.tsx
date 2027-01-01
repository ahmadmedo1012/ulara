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
 * r450 system-layer pass: the entrance stagger is token-driven and
 * capped (styles/shell/fullscreen-menu.css — one rhythm for the whole
 * layer, never a private millisecond literal), and the exit rides the
 * wave 7-a contract: useDelayedUnmount + data-closing keeps the surface
 * mounted while `ulara-overlay-out` plays, exactly like Modal and Sheet.
 *
 * Reduced motion is a CSS contract: the stagger is disabled wholesale,
 * rows land at final opacity at once, and the exit duration collapses
 * to ~0 so the delayed unmount is instant. RTL needs no logic: the rows
 * flow in the document direction and the close seat sits at the
 * inline-end.
 */
import { useEffect, useRef, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { Icon } from '../Icon';
import type { NavGroup } from '../../lib/nav';
import { OVERLAY_HISTORY_MARKER } from '../../lib/overlayStack';
import { useFocusTrap } from './useFocusTrap';
import { useDelayedUnmount } from './useDelayedUnmount';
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
  const overlayId = useFocusTrap({ open, containerRef: cardRef, closeOnEscape: true, onClose, overlayKind: 'fullscreen-menu' });
  const navigate = useNavigate();
  const pendingSearchPop = useRef<(() => void) | null>(null);
  useEffect(() => () => {
    if (pendingSearchPop.current) window.removeEventListener('popstate', pendingSearchPop.current);
  }, []);

  const ownsEntry = () => window.history.state?.[OVERLAY_HISTORY_MARKER] === overlayId;
  const followLink = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    // Leave modified clicks and other native link actions to the browser.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const { pathname, search, hash } = window.location;
    // Replace the marker, not the page beneath it. Closing on the
    // current route instead lets the overlay consume its own marker.
    if (to !== pathname + search + hash) navigate(to, { replace: ownsEntry() });
    onClose();
  };

  const openSearch = () => {
    if (!onOpenCommandPalette || pendingSearchPop.current) return;
    if (!ownsEntry()) {
      onClose();
      onOpenCommandPalette();
      return;
    }
    // Let the menu's close pop its entry first. Otherwise the palette
    // pushes another marker over it and leaves a dead Back step.
    const afterClose = () => {
      pendingSearchPop.current = null;
      onOpenCommandPalette();
    };
    pendingSearchPop.current = afterClose;
    window.addEventListener('popstate', afterClose, { once: true });
    onClose();
  };

  // wave 7-a (audit 0-c P2-1): stay mounted through the exit fade,
  // then unmount — the safety-net timeout inside the hook covers
  // environments where animationend never fires.
  const { rendered, onExitEnd } = useDelayedUnmount(open, '--motion-duration-overlay');

  // Any navigation while open closes the menu — a link click closes
  // instantly via its onClick, and a programmatic navigation (guard
  // bounce, palette jump) closes here instead of stranding the trap.
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (open) onClose();
  }, [pathname, open, onClose]);

  if (!rendered) return null;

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
      data-closing={!open ? 'true' : undefined}
      onAnimationEnd={(e) => {
        if (e.animationName === 'ulara-overlay-out') onExitEnd();
      }}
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
                      onClick={(event) => followLink(event, item.to)}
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
            onClick={openSearch}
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