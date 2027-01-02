import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronsLeft, ChevronsRight, ChevronDown, Grid2X2, Search, X, Compass } from 'lucide-react';
import { Icon } from '../Icon';
import { Logo } from '../../brand';
import { Tooltip } from '../overlays';
import { FOCUSABLE_SELECTOR } from '../overlays/useFocusTrap';
import { ThemeToggle } from './ThemeToggle';
import { useAuthStore } from '../../stores/auth.store';
import { useMe } from '../../hooks/useAuth';
// R325 §R325.m (P2.3): the sidebar footer's role-identity seat — the
// same accent key AppShell stamps on <body data-role> (useRoleAccent)
// + the mono code table (STU/FAC/DPT/DEA/ADM/QUA/OWN). The PATTERN
// chip selects its --app-role-pat-* seat in r325-shell.css via
// [data-role] — one identity recipe, no new colours.
import { useRoleAccent, ROLE_ACCENT_CODES } from '../../hooks/useRoleAccent';
import { useOnboardingStore } from '../../stores/onboarding.store';
import { useUiStore } from '../../stores/ui.store';
import { acquireScrollLock, releaseScrollLock } from '../../lib/scrollLock';
import { OVERLAY_HISTORY_MARKER, overlayStack } from '../../lib/overlayStack';
import { useRoleDrawerBand, useRouteFirstDrawerBand } from './useRoleDrawerBand';
import { ROUTES } from '../../lib/routes';
import { useTenantWords } from '../../hooks/useTenantWords';
import { navFor, displayRoleLabel, type NavGroup } from '../../lib/nav';

interface SidebarProps {
  paletteAbove?: boolean;
  onOpenDrawerPalette?: (onNavigate: (href: string) => void, afterDrawerClose: (action: () => void) => void) => void;
}

export function Sidebar({ paletteAbove = false, onOpenDrawerPalette }: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const words = useTenantWords();
  const me = useMe();
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const closeSidebar = useUiStore((s) => s.closeSidebar);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);
  // R325 §R325.m: the identity key (pattern + mono code) for the
  // footer's role seat. Shared cache with AppShell's own useRoleAccent
  // call — no second /auth/me request (react-query dedupes).
  const accentKey = useRoleAccent();
  // Replay trigger writes the shared onboarding store directly — the
  // same store <OnboardingFlow /> renders from (audit 0-f P0-2 fix).
  const startOnboarding = useOnboardingStore((s) => s.start);

  // The drawer registers in the same layout effect that moves focus, so
  // the first keyboard event and overlay-stack ownership cannot disagree.
  const drawerId = useId();
  const sectionsId = useId();
  const [sections, setSections] = useState(false);

  // ── Drawer focus containment (5-B5, A4 P2-5) ─────────────────────
  // The mobile drawer is a side sheet (012 elevation-language), so it
  // must hold focus while it owns the screen — A4 measured 6/6 Tab
  // presses escaping behind the scrim, and focus never entered the
  // drawer on open (activeElement stayed on the burger). The shared
  // useFocusTrap primitive bundles registration + scroll lock + Esc,
  // all three of which the drawer already owns above — mounting it
  // would double-stack the layer. This effect adds exactly the two
  // missing behaviors under the same contract: initial focus on the
  // close button with restore-on-close (Sheet parity), and Tab
  // cycling while the drawer is the topmost layer. Desktop never
  // sees the drawer (the sidebar is persistent chrome there), so the
  // band gate keeps resize edge-cases from trapping Tab in the rail.
  const asideRef = useRef<HTMLElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const drawerOpenerRef = useRef<HTMLElement | null>(null);
  const allSectionsRef = useRef<HTMLButtonElement>(null);
  const drawerSearchRef = useRef<HTMLButtonElement>(null);
  const drawerBand = useRoleDrawerBand();
  const navigate = useNavigate();
  const pendingPop = useRef<(() => void) | null>(null);
  const seatFocus = useRef<{
    action: 'sections' | 'search'; node: HTMLElement; intoFlow: boolean;
    owner: NonNullable<ReturnType<typeof overlayStack.top>>;
  } | null>(null);
  // Sample the live focus owner before React moves the single launcher pair.
  const captureSeatFocus = useCallback((intoFlow: boolean) => {
    seatFocus.current = null;
    const owner = overlayStack.top();
    if (!owner || owner.id !== drawerId || !useUiStore.getState().sidebarOpen ||
        sections || paletteAbove || user?.role !== 'STUDENT' ||
        asideRef.current?.inert || pendingPop.current ||
        window.history.state?.[OVERLAY_HISTORY_MARKER] !== drawerId) return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !asideRef.current?.contains(active) ||
        Boolean(active.closest('.sidebar-nav')) === intoFlow) return;
    const action = active === allSectionsRef.current ? 'sections'
      : active === drawerSearchRef.current ? 'search' : null;
    if (action) seatFocus.current = { action, node: active, intoFlow, owner };
  }, [drawerId, sections, paletteAbove, user?.role]);
  const routeFirstBand = useRouteFirstDrawerBand(captureSeatFocus);
  const routeFirst = drawerBand && routeFirstBand && !sections && user?.role === 'STUDENT';
  useLayoutEffect(() => useUiStore.subscribe((next, previous) => {
    if (next.sidebarOpen !== previous.sidebarOpen) seatFocus.current = null;
  }), []);


  // Navigate from the base drawer marker, including from an index or
  // palette result. Each native Back closes one registered upper step.
  // Replacing only the base marker avoids a duplicate page on Back.
  const atDrawerEntry = useCallback((finish: (ownsEntry: boolean) => void) => {
    if (pendingPop.current) return;
    const check = (remainingFrames = 8) => {
      const marker = window.history.state?.[OVERLAY_HISTORY_MARKER];
      const top = overlayStack.top();
      if (marker === sectionsId && marker !== top?.id && remainingFrames > 0) {
        requestAnimationFrame(() => check(remainingFrames - 1));
        return;
      }
      if (marker !== drawerId && marker === top?.id &&
          (marker === sectionsId || top?.kind === 'command-palette')) {
        const afterBack = () => {
          pendingPop.current = null;
          queueMicrotask(() => check());
        };
        pendingPop.current = afterBack;
        window.addEventListener('popstate', afterBack, { once: true });
        window.history.back();
        return;
      }
      finish(marker === drawerId);
    };
    check();
  }, [drawerId, sectionsId]);
  useEffect(() => () => {
    if (pendingPop.current) window.removeEventListener('popstate', pendingPop.current);
  }, []);

  const dismissDrawer = () => atDrawerEntry(closeSidebar);

  const navigateFromDrawer = (href: string) => atDrawerEntry(ownsEntry => {
    if (href !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      navigate(href, { replace: ownsEntry });
    }
    closeSidebar();
  });

  const afterDrawerClose = (action: () => void) => atDrawerEntry(ownsEntry => {
    if (ownsEntry) {
      const afterClose = () => {
        pendingPop.current = null;
        queueMicrotask(action);
      };
      pendingPop.current = afterClose;
      window.addEventListener('popstate', afterClose, { once: true });
      closeSidebar();
    } else {
      closeSidebar();
      requestAnimationFrame(action);
    }
  });

  // Unwind nested drawer screens before dropping the mobile seat at the
  // responsive boundary. The normal desktop sidebar is never trapped.
  useEffect(() => {
    if (!drawerBand && sidebarOpen) atDrawerEntry(closeSidebar);
  }, [drawerBand, sidebarOpen, atDrawerEntry, closeSidebar]);

  useLayoutEffect(() => {
    if (asideRef.current) asideRef.current.inert = paletteAbove || (drawerBand && !sidebarOpen);
  }, [drawerBand, sidebarOpen, paletteAbove]);

  useLayoutEffect(() => {
    if (!sidebarOpen || !sections) return;
    // A separate Back step, not a second trap or scroll lock.
    overlayStack.register(sectionsId, 'sidebar-drawer');
    return () => overlayStack.unregister(sectionsId);
  }, [sections, sectionsId, sidebarOpen]);

  useLayoutEffect(() => {
    const drawer = asideRef.current;
    if (!sidebarOpen || !drawer) {
      const opener = drawerOpenerRef.current;
      drawerOpenerRef.current = null;
      if (opener) queueMicrotask(() => {
        if (useUiStore.getState().sidebarOpen || !opener.isConnected) return;
        const target = opener.getClientRects().length > 0 ? opener : document.querySelector<HTMLElement>('.topbar-title');
        target?.focus({ preventScroll: true });
      });
      return;
    }
    const previousActive = document.activeElement as HTMLElement | null;
    drawerOpenerRef.current = previousActive && previousActive !== document.body && !drawer.contains(previousActive)
      ? previousActive
      : document.querySelector<HTMLElement>('.topbar-mobile-toggle');
    const focusClose = () => closeBtnRef.current?.focus({ preventScroll: true });
    // Prefer synchronous entry. Bound the fallback to the opening
    // animation window when a viewport change delays inherited styles.
    // Never steal focus once the user has already entered the drawer.
    let frame = 0;
    const focusDeadline = performance.now() + 420;
    const enter = () => {
      if (drawer?.contains(document.activeElement)) return;
      focusClose();
      if (!drawer?.contains(document.activeElement) && performance.now() < focusDeadline) {
        frame = requestAnimationFrame(enter);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      // A layer opened above the drawer owns its keyboard events.
      const inSections = overlayStack.isTop(sectionsId);
      if (!inSections && !overlayStack.isTop(drawerId)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (inSections) setSections(false);
        else closeSidebar();
        return;
      }
      if (e.key !== 'Tab') return;
      const all = Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
        .filter((el) => el.tabIndex >= 0);
      // tabindex=-1 (for example a dormant theme radio) and invisible
      // controls are not part of the native sequence. Layoutless tests
      // can still exercise the trap's boundaries in DOM order.
      const nodes = drawer.getClientRects().length === 0 ? all : all.filter((el) =>
        el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible');
      if (nodes.length === 0) { e.preventDefault(); return; }
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;
      // Body-focus leak reclaim (15-g P2-2): a click on non-focusable
      // drawer chrome parks focus on <body> — pull it back inside
      // instead of letting Tab walk the app behind the scrim.
      if (!(active instanceof Node) || !drawer.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    overlayStack.register(drawerId, 'sidebar-drawer');
    document.addEventListener('keydown', onKey, true);
    enter();
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey, true);
      overlayStack.unregister(drawerId);
    };
    // (r134 lint adoption: the old `eslint-disable-next-line
    // react-hooks/exhaustive-deps` here became an unused directive under
    // the adopted plugin version — removed.)
  }, [closeSidebar, sidebarOpen, drawerId, sectionsId]);

  // Lock body scroll only while the mobile drawer is open. Goes through
  // the shared ref-counted lock (lib/scrollLock, 11-e P2-12) so a drawer
  // cycle can no longer silently drop a modal's lock: the old inline
  // `body.style.overflow` write clobbered whatever useFocusTrap had saved.
  useEffect(() => {
    if (!sidebarOpen) return;
    acquireScrollLock('sidebar-drawer');
    return () => releaseScrollLock('sidebar-drawer');
  }, [sidebarOpen]);

  /* ── Collapsible nav groups (r183-B7, A4 P2-3) ────────────────────
     Groups flagged `collapsed` in nav.ts render as ONE toggle row in
     the full-label sidebar (drawer + desktop) so the student drawer's
     default scrollHeight stays ≤2 screens at 390px. Two rules:
       - the group AUTO-EXPANDS while one of its routes is the active
         page (the sidebar's single active marker must never hide
         behind a collapsed header — A4's «كل مسار له علامة جانبية
         واحدة» contract);
       - a user toggle is sticky for the sidebar's life and beats the
         derived default (deliberately collapsing your own active
         group is allowed).
     The icon rail ignores the accordion: it renders every item as an
     icon anyway, and a chevron row in a 64px rail would be a dead
     control. */
  const location = useLocation();
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({});
  const toggleGroup = (label: string, next: boolean) => {
    setGroupOverrides((prev) => ({ ...prev, [label]: next }));
  };
  const isGroupActive = (g: NavGroup) =>
    g.items.some(
      (it) => location.pathname === it.to || location.pathname.startsWith(`${it.to}/`),
    );

  // Reflect collapse state on the shell so the grid track resizes.
  // Toggled on documentElement so any descendent (topbar, etc.) can read it.
  // 5-C3 (A9 P1-2 residual, live-measured): this ran in useEffect, so
  // the FIRST shell paint rendered the .has-shell grid with the
  // expanded default track (no attribute yet) and the attribute then
  // animated the track 240px→64px AFTER paint — a cascade of
  // layout-shift entries under the whole content column whenever the
  // shell chunk resolved past the first frame (measured CLS up to
  // 0.242 on /teacher/assignments, intermittent by chunk timing).
  // useLayoutEffect lands the attribute before the browser ever
  // paints the shell, so a returning user's persisted collapsed state
  // applies from pixel one — exactly like the pre-paint theme script.
  // The toggle re-seats the rail INSTANTLY: layout-property animation
  // is banned by the motion gate (reflow on interaction), and the old
  // 420ms inline-size ease spilled the slab over the already-moved
  // grid track. The shell's living motion stays compositor-only
  // (medallion orbit, bell spring, pill seats).
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (sidebarCollapsed) root.setAttribute('data-sidebar-collapsed', '');
    else root.removeAttribute('data-sidebar-collapsed');
  }, [sidebarCollapsed]);

  // Cmd/Ctrl+B toggles the desktop collapse (Notion-style).
  // 15-e P1-4: inert while ANY overlay layer is open — the same guard
  // ⌘K uses (GlobalSearch) — so a keyboard user focused on a dialog
  // never toggles shell state behind the scrim. This now also covers
  // the mobile drawer itself (registered above): while the drawer is
  // open, the chord belongs to the overlay layer, not the shell.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'B')) {
        if (!overlayStack.isEmpty()) return;
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        e.preventDefault();
        toggleSidebarCollapsed();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebarCollapsed]);

  /* ── r404 W1: THE SLIDING ACTIVE PILL ─────────────────────────────
     One measured route marker travels between the active
     rows on the snappy spring — transform only, the FLIP grammar with
     a single moving element. Recomputed on route change, on collapse
     / drawer toggles, and on nav resizes (an accordion group opening
     above the active row moves it). */
  const navScrollRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const wasSections = useRef(false);
  const wasPaletteAbove = useRef(false);
  const rootScroll = useRef(0);
  useLayoutEffect(() => {
    if (sidebarOpen && drawerBand) {
      if (!paletteAbove && (sections || wasSections.current) && sections !== wasSections.current) {
        if (navScrollRef.current) navScrollRef.current.scrollTop = sections ? 0 : rootScroll.current;
        (sections ? drawerSearchRef : allSectionsRef).current?.focus({ preventScroll: true });
      } else if (!paletteAbove && wasPaletteAbove.current) {
        drawerSearchRef.current?.focus({ preventScroll: true });
      }
    } else if (!sidebarOpen && sections) setSections(false);
    wasSections.current = sidebarOpen && sections;
    wasPaletteAbove.current = paletteAbove;
  }, [drawerBand, sidebarOpen, sections, paletteAbove]);
  useLayoutEffect(() => {
    const transfer = seatFocus.current;
    seatFocus.current = null;
    if (!transfer || transfer.intoFlow !== routeFirst || !drawerBand ||
        !sidebarOpen || sections || paletteAbove || asideRef.current?.inert ||
        pendingPop.current || overlayStack.top() !== transfer.owner ||
        window.history.state?.[OVERLAY_HISTORY_MARKER] !== drawerId ||
        document.activeElement !== document.body || transfer.node.isConnected) return;
    const target = (transfer.action === 'sections' ? allSectionsRef : drawerSearchRef).current;
    if (target && asideRef.current?.contains(target) &&
        Boolean(target.closest('.sidebar-nav')) === transfer.intoFlow) target.focus();
  }, [routeFirst, drawerBand, sidebarOpen, sections, paletteAbove, drawerId]);
  const positionPill = useCallback(() => {
    const nav = navScrollRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return;
    const active = nav.querySelector<HTMLElement>('.nav-item.on, .nav-item[aria-current="page"]');
    if (!active) {
      pill.dataset.state = 'empty';
      return;
    }
    // The pill is absolute inside the nav's SCROLLED content: the
    // travel must include how far that content is scrolled.
    const navRect = nav.getBoundingClientRect();
    const r = active.getBoundingClientRect();
    pill.dataset.state = 'ready';
    pill.style.height = `${r.height}px`;
    pill.style.setProperty('--sb-pill-x', `${r.left - navRect.left + nav.scrollLeft}px`);
    pill.style.setProperty('--sb-pill-w', `${r.width}px`);
    pill.style.setProperty(
      '--sb-pill-y',
      `${r.top - navRect.top + nav.scrollTop}px`,
    );
  }, []);
  useLayoutEffect(() => {
    positionPill();
  }, [location.pathname, sidebarCollapsed, sidebarOpen, sections, positionPill]);
  useEffect(() => {
    const nav = navScrollRef.current;
    if (!nav || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => positionPill());
    ro.observe(nav);
    return () => ro.disconnect();
  }, [positionPill]);

  if (!user) return null;
  const groups = navFor(user.role, words.provider);

  // Composite role label that surfaces leadership appointments inline.
  const position = me.data?.teacherProfile?.position ?? null;
  const positionFacultyName = me.data?.teacherProfile?.positionFaculty?.name ?? null;
  const roleLabel = displayRoleLabel(user.role, position, positionFacultyName, words.provider);

  const launcherActions = (
    <div className="sidebar-launcher-actions">
      {sections ? (
        <button type="button" className="sidebar-launcher-action" onClick={() => setSections(false)} aria-label="الرجوع إلى القائمة">
          <Icon icon={ArrowRight} size={16} /> رجوع
        </button>
      ) : (
        <button type="button" className="sidebar-launcher-action" ref={allSectionsRef} onClick={() => {
          rootScroll.current = navScrollRef.current?.scrollTop ?? 0;
          setSections(true);
        }}>
          <Icon icon={Grid2X2} size={16} /> كل الأقسام
        </button>
      )}
      {onOpenDrawerPalette && (
        <button type="button" className="sidebar-launcher-action" ref={drawerSearchRef} onClick={() => onOpenDrawerPalette(navigateFromDrawer, afterDrawerClose)} aria-haspopup="dialog">
          <Icon icon={Search} size={16} /> البحث والأوامر
        </button>
      )}
    </div>
  );

  const cls = [
    'sidebar',
    routeFirst && !paletteAbove ? 'sidebar-route-first' : '',
    sidebarOpen ? 'open' : '',
    sidebarCollapsed ? 'collapsed' : '',
    /* r350 (B1): the explicit rail flag — the icon-rail state was only
       inferable from the class list; probes now match .sidebar.rail. */
    sidebarCollapsed ? 'rail' : '',
  ].filter(Boolean).join(' ');

  return (
    <>
      {/* r143 (T1-f F3): <nav>, not <aside> — the sidebar is the
          PRIMARY navigation surface on desktop (the <nav> bottom-bar
          is display:none >640px), and aside landmarks don't show under
          the NVDA/JAWS navigation list. No CSS impact: every rule
          targets .sidebar, never the tag. */}
      {/* (r157 6A4-8: data-collapsed attribute dropped — the collapse
          channel consumers read is html[data-sidebar-collapsed],
          written by the useLayoutEffect above; this attr had zero
          readers.) */}
      <nav ref={asideRef} className={cls} id="app-primary-navigation"
        aria-label={drawerBand && sections ? 'كل الأقسام' : 'القائمة الرئيسية'}
        aria-hidden={(drawerBand && !sidebarOpen) || paletteAbove || undefined}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark">
            <Logo variant="mark" size={24} />
          </div>
          <div className="sidebar-brand-text">
            <div className="sidebar-brand-name">{drawerBand && sections ? 'كل الأقسام' : 'أُلارا'}</div>
            <div className="sidebar-brand-sub">{roleLabel}</div>
          </div>
          {/* Desktop: collapse / expand */}
          <button
            type="button"
            className="sidebar-collapse-btn hide-on-mobile"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'توسعة القائمة' : 'طيّ القائمة'}
            title={sidebarCollapsed ? 'توسعة القائمة (Ctrl+B)' : 'طيّ القائمة (Ctrl+B)'}
          >
            <Icon icon={sidebarCollapsed ? ChevronsLeft : ChevronsRight} size={16} />
          </button>
          {/* Mobile: explicit close button (always visible inside drawer) */}
          <button
            ref={closeBtnRef}
            type="button"
            className="sidebar-mobile-close"
            onClick={dismissDrawer}
            aria-label="إغلاق القائمة"
            title="إغلاق"
          >
            <Icon icon={X} size={18} />
          </button>
        </div>

        {drawerBand && !routeFirst && launcherActions}

        {/* 4-A2 P1-2: the nav groups live in their own .sidebar-nav
            scroller so the footer below stays PINNED — the whole
            .sidebar used to be the scroll container, which pushed the
            account cluster (logout / theme / tour) below the fold in
            every shell state (footer y=924+ on a 900px viewport).
            Descendant selectors (drawer stagger, tooltips) are
            unaffected: the .nav-group elements stay siblings inside
            this wrapper. */}
        <div className="sidebar-nav" ref={navScrollRef}>
          {/* r404 W1: the travelling active seat (positioned by the
              effect above; decorative). */}
          <span className="sb-pill" ref={pillRef} aria-hidden />
          {groups.map((g) => {
            /* r183-B7 (accordion-band fix): the accordion applies in
               the full-label sidebar — the mobile DRAWER (drawerBand,
               ≤920px, where the .collapsed class is inert CSS: drawer
               styles are band-scoped) and the desktop EXPANDED
               sidebar. The original `!sidebarCollapsed` gate read the
               desktop ICON-RAIL preference, which DEFAULTS to true —
               so a fresh user never saw the accordion in the drawer
               and the re-cut had no effect (measured 1841px). */
            const accordion = g.collapsed === true && (drawerBand ? !sections : !sidebarCollapsed);
            const groupOpen = drawerBand && sections ? true : groupOverrides[g.label] ?? (!accordion || isGroupActive(g));
            return (
            <div
              className="nav-group"
              key={g.label}
              /* r305 (the reference markup pass, task 2-a): state hooks on the
                 group wrapper, not a DOM redesign — data-nav-group marks
                 the group for the shell CSS, and the accordion groups
                 expose their derived state as data-collapsible /
                 data-group-open so r305-shell.css can style the toggle,
                 its stagger and its states without reaching into JS.
                 aria-expanded on the toggle below stays the a11y source
                 of truth (states-truthful contract); these attributes
                 mirror it for selectors only. Everything else — classes,
                 inline presentation, behavior — is untouched. */
              data-nav-group=""
              data-collapsible={accordion ? 'true' : undefined}
              data-group-open={accordion ? (groupOpen ? 'true' : 'false') : undefined}
            >
              {accordion ? (
                /* The section label becomes the disclosure toggle —
                   same look (the .nav-section-label class carries the
                   type styling), plus a rotating chevron (the
                   AdminPages faculty-card precedent) and the drawer
                   band's 44px touch floor. Inline resets only: no new
                   stylesheet rules (CSS files are frozen for this
                   wave). */
                <button
                  type="button"
                  className="nav-section-label nav-group-toggle"
                  aria-expanded={groupOpen}
                  onClick={() => toggleGroup(g.label, !groupOpen)}
                  title={groupOpen ? `طيّ ${g.label}` : `توسيع ${g.label}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--sp-2)',
                    width: '100%',
                    minBlockSize: '44px',
                    marginBlockEnd: 'var(--sp-1)',
                    background: 'none',
                    border: 0,
                    padding: '0 var(--sp-3)',
                    font: 'inherit',
                    fontWeight: 'var(--fw-semibold)',
                    letterSpacing: 'inherit',
                    cursor: 'pointer',
                    textAlign: 'start',
                    borderRadius: 0,
                  }}
                >
                  <span style={{ flex: 1, textAlign: 'start', minWidth: 0 }}>{g.label}</span>
                  <Icon
                    icon={ChevronDown}
                    size={14}
                    aria-hidden
                    style={{
                      color: 'currentColor',
                      flexShrink: 0,
                      transition: 'transform var(--t-base) var(--ease)',
                      transform: groupOpen ? 'rotate(180deg)' : 'none',
                    }}
                  />
                </button>
              ) : (
                <div className="nav-section-label">{g.label}</div>
              )}
              {groupOpen && g.items.map((item) => {
                const link = (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `nav-item${isActive ? ' on' : ''}`}
                    onClick={(event) => {
                      if (!sidebarOpen || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      navigateFromDrawer(item.to);
                    }}
                    /* Collapsed rail a11y (axe link-name, serious): the
                       visible .nav-label is display:none when collapsed and
                       the portaled Tooltip only wires aria-describedby —
                       a description, not an accessible name. aria-label
                       restores the name exactly when the text is hidden. */
                    aria-label={sidebarCollapsed ? item.label : undefined}
                  >
                    {/* r438: the R325 ink fill-wipe child (.nav-fill) is
                        retired — r404's `display: none` made it a dead
                        seat, and its residual computed paint (transform
                        none + var(--app-ink) background) misread as a
                        landed ground inside the contrast audits (B1 measured
                        ink-on-ink 1.97:1 light / 1.61:1 dark from a slab
                        nothing renders). The current .sb-pill is
                        the row's only painted ground (r404 §4). */}
                    <span className="nav-icon">
                      <Icon icon={item.icon} size={16} />
                    </span>
                    <span className="nav-label">{item.label}</span>
                    {item.badge && (
                      <span className={`nav-badge${item.badge.tone ? ' ' + item.badge.tone : ''}`}>
                        {item.badge.text}
                      </span>
                    )}
                  </NavLink>
                );
                /* Collapsed icon rail: label via the portaled Tooltip
                   primitive — hover-intent + instant on keyboard focus +
                   aria-describedby. Replaces the old title-attribute ::after
                   tooltip, which was clipped by the sidebar's
                   overflow-x:hidden and hover-only (audit 0-c P2-4). Tooltip
                   renders a fragment (no wrapper DOM), so the NavLink stays
                   a direct .nav-group child and the v16 drawer :nth-child
                   stagger keeps matching. */
                if (item.to === ROUTES.studentSchedule && drawerBand) {
                  return <Fragment key={item.to}>{link}{routeFirst && launcherActions}</Fragment>;
                }
                return sidebarCollapsed && !drawerBand ? (
                  <Tooltip key={`tip-${item.to}`} content={item.label}>
                    {link}
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </div>
            );
          })}
        </div>

        <div className="sidebar-footer">
          {/* R325 §R325.m — the ROLE IDENTITY seat (pattern chip + mono
              code). Recognizable with colour off: the pattern is ink at
              the element's own currentColor (--app-role-pat-*), the code
              rides --fs-mono-md dir="ltr". Decorative for AT (the role
              is already announced by .sidebar-user-role below); the
              title names it for sighted users. Hidden on the collapsed
              rail (r325-shell.css) like every other footer label. */}
          {accentKey && (
            <div
              className="sidebar-role-id"
              data-role={accentKey}
              aria-hidden
              title={`${roleLabel} · ${ROLE_ACCENT_CODES[accentKey]}`}
            >
              <span className="sidebar-role-pat" />
              <span className="sidebar-role-code" dir="ltr">{ROLE_ACCENT_CODES[accentKey]}</span>
            </div>
          )}
          {/* r350 (B1 — the single-toggle law): the 3-way control is
              the EXPANDED sidebar's (and the mobile drawer's) full
              seat; on the COLLAPSED rail it does not render at all —
              the topbar's compact toggle (R325) is then the one theme
              control in view, ending the measured "rail + topbar = two
              toggles" defect. Three cramped 3-way segments in a 64px
              rail carried no labels and read as mystery icons. */}
          {(!sidebarCollapsed || drawerBand) && <ThemeToggle />}
          {/* R319 (c1-A · B1b): the tour button's label is only hidden
              on the COLLAPSED DESKTOP RAIL — in the mobile drawer it
              must always read «عرض الجولة». `sidebarCollapsed` persists
              across bands (zustand), so a user who collapsed the
              desktop rail then opened the phone drawer used to get the
              orphan compass icon with no label (owner screenshot). */}
          {/* r350 (B1): the collapsed-rail footer buttons get the SAME
              portaled Tooltip the nav items carry — the native title
              attribute is clipped by the sidebar's overflow context
              (the nav items' audit 0-c P2-4 finding, applied to the
              footer cluster the same defect lived in). */}
          {sidebarCollapsed && !drawerBand ? (
            <Tooltip content="إعادة عرض الجولة">
              <button
                type="button"
                className="sidebar-tour-trigger"
                onClick={() => startOnboarding({ replay: true })}
                aria-label="إعادة عرض الجولة"
              >
                <Icon icon={Compass} size={16} />
              </button>
            </Tooltip>
          ) : (
          <button
            type="button"
            className="sidebar-tour-trigger"
            onClick={() => {
              if (drawerBand) afterDrawerClose(() => startOnboarding({ replay: true }));
              else startOnboarding({ replay: true });
            }}
            title="إعادة عرض الجولة"
            aria-label="إعادة عرض الجولة"
          >
            <Icon icon={Compass} size={16} />
            <span>عرض الجولة</span>
          </button>
          )}
                  </div>
      </nav>

      <div
        className={`sidebar-backdrop${sidebarOpen ? ' show' : ''}`}
        onClick={dismissDrawer}
        aria-hidden
      />
    </>
  );
}
