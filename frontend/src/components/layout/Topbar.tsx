import { useRoleDrawerBand } from './useRoleDrawerBand';
import { useEffect, useMemo, useState, useRef } from 'react';
import { Menu, MessageSquarePlus, LogOut, User as UserIcon, Sun, Moon, Search, Building2, Sparkles, Home, ChevronLeft, Rows3, AlignJustify } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../Icon';
import { UserAvatar } from '../primitives';
import { GlobalSearch } from './GlobalSearch';
import { NotificationDropdown } from './NotificationDropdown';
import { Dropdown, DropdownItem, DropdownSeparator } from '../overlays';
// r420 P4: the full-screen route index — a CONCRETE import (the
// AppShell precedent): shell tests mock the overlays barrel, and a
// barrel import here would resolve this seat to undefined there.
import { FullScreenMenu } from '../overlays/FullScreenMenu';
import { useUiStore } from '../../stores/ui.store';
import { useAuthStore, type MembershipInfo, type AppRole } from '../../stores/auth.store';
import { useThemeStore, resolveTheme } from '../../stores/theme.store';
import { useLogout, useMe, useSelectInstitution } from '../../hooks/useAuth';
import { useMyProfile, apiErrorMessage } from '../../hooks/useResources';
import { useStudentDashboard } from '../../hooks/resources/student';
import { countAr } from '../../lib/format';
import { useTenantWords } from '../../hooks/useTenantWords';
import { navFor, roleWord, ROLE_LABELS, displayRoleLabel } from '../../lib/nav';
import { setThemeWithReveal } from './themeReveal';
import { initDensity, toggleDensity, type Density } from '../../lib/r404Density';
import { toast } from '../../lib/toast';
// r351 A2 (Q1f): the feedback sheet opens from the user menu — the
// floating FAB is retired.
import { openFeedback } from '../feedback/feedbackSeat';

interface TopbarProps {
  /** Opens the ⌘K command palette — the mobile-band search surface
   *  (4-A2 P1-3): the search pill is display:none ≤1200px, so the
   *  topbar's search icon button and the "/" chord both route here. */
  onOpenCommandPalette?: () => void;
  /** r404 W1: the resolved page name for the breadcrumb trail
   *  (AppShell's resolveTitle — nav.ts remains the single source). */
  title?: string;
}

/** r404 W1: the density control's Lucide glyph — compact vs roomy rows. */
function DensityGlyph({ compact }: { compact: boolean }) {
  return <Icon icon={compact ? AlignJustify : Rows3} size={18} />;
}

/** The quiet group-context kicker (R305-A4 the reference pass): the section
 *  label the active route lives under in the sidebar, derived from the
 *  SAME nav.ts data the sidebar renders — nav and title can never
 *  drift. Truthful by construction: it renders only when the current
 *  pathname is EXACTLY one of the role's nav destinations; detail
 *  pages, redirects and unknown paths render no kicker rather than a
 *  guess. The `.topbar-kicker` class is new markup vocabulary (no CSS
 *  removed) — r305-shell.css owns its quiet xxs chrome voice. */
function useNavGroupKicker(role: AppRole | undefined, pathname: string): string | null {
  const { provider } = useTenantWords();
  return useMemo(() => {
    if (!role) return null;
    for (const group of navFor(role, provider)) {
      for (const item of group.items) {
        if (item.to === pathname) return group.label;
      }
    }
    return null;
  }, [role, pathname, provider]);
}

/** Student scope chip — the college name next to the page title.
 *
 * Lives in its own component so `useMyProfile` (GET /me/profile)
 * only fires for the one role that renders the chip (11-e P1-4):
 * the query used to run for every role even though TEACHER/ADMIN/
 * QUALITY/OWNER never read it — four roles paying a likely-403
 * request per shell mount. The hook itself is ungated
 * (hooks/useResources.ts is 12-9's), so the gate is structural. */
function StudentScopeChip() {
  const profileQ = useMyProfile();
  const words = useTenantWords({ passive: true });
  const name = profileQ.data?.student?.faculty?.name ?? null;
  if (!name || words.provider) return null;
  return (
    <span className="topbar-scope" data-context="faculty" title={`الكلّيّة: ${name}`}>
      {name}
    </span>
  );
}

/** r369 slice 02: the collector chip — the student's real «نقاط إتقان»
 *  total in the topbar, from useStudentDashboard (GET /me/dashboard,
 *  kpi.totalXp — the same query the dashboard and the gamification
 *  page already read; no new endpoint, the leaderboard-ranked scale).
 *  Honest by construction: on error the chip hides rather than guess,
 *  a zero balance renders «0 نقطة إتقان» plainly, and the chip links
 *  to /student/gamification where the number is explained. A streak
 *  row was considered and rejected — no streak data exists anywhere
 *  in the app, so faking one would lie. Rendered only for STUDENT
 *  (the structural gate — same precedent as StudentScopeChip above);
 *  the shell hides it below 921px. */
function StudentXpChip() {
  const dash = useStudentDashboard();
  const navigate = useNavigate();
  if (dash.isError) return null;
  const totalXp = dash.data?.kpi?.totalXp;
  if (totalXp === undefined) {
    return (
      <span className="topbar-xp topbar-xp-loading" aria-hidden="true">
        <Icon icon={Sparkles} size={16} />
        …
      </span>
    );
  }
  const label = countAr(totalXp, ['نقطة إتقان واحدة', 'نقطتا إتقان', 'نقاط إتقان', 'نقطة إتقان']);
  return (
    <button
      type="button"
      className="topbar-xp"
      onClick={() => navigate('/student/gamification')}
      title={`رصيدك: ${label}. افتح صفحة الإنجازات`}
      aria-label={`${label}. افتح صفحة الإنجازات`}
    >
      <Icon icon={Sparkles} size={16} />
      {label}
    </button>
  );
}

/** r178 (multi-institution): the institution context chip — the
 *  current institution («مساحة عمل أُلارا») rendered in the topbar so the
 *  visitor always knows which institution's context the token carries.
 *  Single-membership users get the passive `.topbar-scope` pill (the
 *  same class the student faculty chip and admin scope chip already
 *  use — tokens only, zero new CSS). Multi-membership users get a
 *  dropdown switcher instead: choosing an entry POSTs
 *  /auth/select-institution, the store's context + token update, and
 *  the mutation invalidates every cached query — the mounted ones
 *  (including /auth/me) refetch in place under the new context, which
 *  is the in-place refresh the r178 contract prefers over a reload. */
function InstitutionChip() {
  const user = useAuthStore((s) => s.user);
  const currentInstitution = useAuthStore((s) => s.currentInstitution);
  const memberships = useAuthStore((s) => s.memberships);
  const selectInstitution = useSelectInstitution();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  /* Only authenticated sessions render the chip. Three shapes:
   *  - zero memberships (platform OWNER) → no chip;
   *  - one membership → the passive pill when the context is set (the
   *    server auto-selects the single membership at every mint, so a
   *    context-less single membership is a transient refresh race —
   *    nothing to render yet);
   *  - MULTIPLE memberships → the switcher, ALSO when the context is
   *    null: a refresh re-resolves multi-membership sessions to no
   *    context (Agent B's contract), and the switcher is then the ONLY
   *    in-shell path to re-select — without it the session would sit
   *    context-less with every institution route 403ing. */
  if (!user || memberships.length === 0) return null;
  if (memberships.length <= 1 && !currentInstitution) return null;

  const contextLost = memberships.length > 1 && !currentInstitution;

  const switchMembership = (membership: MembershipInfo) => {
    setMenuOpen(false);
    selectInstitution.mutate(
      { institutionId: membership.institutionId },
      {
        onSuccess: () => {
          toast.success(`أنت الآن ضمن «${membership.name}».`, { title: 'تمّ تبديل المؤسسة' });
        },
        onError: (error) => {
          // D17-3: the backend's Arabic message (403 INSTITUTION_
          // CONTEXT_INVALID «عضوية المؤسسة غير نشطة أو غير صالحة»…).
          toast.error(
            apiErrorMessage(error, 'تعذّر تبديل المؤسسة. حاول مجدداً.'),
            { title: 'تعذّر التبديل' },
          );
        },
      },
    );
  };

  if (memberships.length <= 1) {
    return (
      <span className="topbar-scope" data-context="institution" title={`المؤسسة الحالية: ${currentInstitution!.name}`}>
        <Icon icon={Building2} size={16} />
        {currentInstitution!.name}
      </span>
    );
  }

  return (
    <>
      {/* The trigger is a quiet ghost button (the shell's existing
          chrome vocabulary — border-shift hover, no lift, no new
          colors); ≤920px the name folds away and the icon + aria-label
          keep the control named. Keyboard reach: natural Tab stop, the
          Dropdown owns arrows/Esc/focus-return once open. */}
      <button
        type="button"
        ref={triggerRef}
        className="btn ghost sm topbar-inst-trigger"
        onClick={() => setMenuOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={contextLost ? 'اختيار المؤسسة' : 'المؤسسة الحالية'}
        aria-description={currentInstitution?.name}
        title={
          contextLost
            ? 'اختر المؤسسة التي ستعمل ضمنها في هذه الجلسة'
            : `المؤسسة الحالية: ${currentInstitution!.name}`
        }
        /* Truthful-state hook for the shell CSS (r305-shell.css): the
           context-less multi-membership session («اختر مؤسستك») may
           carry the unread-urgency signal, the settled chip must not. */
        data-context-lost={contextLost ? 'true' : undefined}
      >
        <Icon icon={Building2} size={16} />
        <span className="hide-on-mobile">
          {contextLost ? 'اختر مؤسستك' : currentInstitution!.name}
        </span>
      </button>
      <Dropdown
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        anchorRef={triggerRef}
        placement="end"
        ariaLabel={contextLost ? 'اختيار المؤسسة' : 'تبديل المؤسسة'}
      >
        {memberships.map((membership) => {
          const isCurrent =
            !contextLost && membership.institutionId === currentInstitution!.id;
          return (
            <DropdownItem
              key={membership.institutionId}
              disabled={isCurrent || selectInstitution.isPending}
              onSelect={() => switchMembership(membership)}
            >
              <Icon icon={Building2} size={16} />
              <span className="topbar-inst-name">{membership.name}</span>
              <span className="topbar-inst-role">{ROLE_LABELS[membership.role] ?? membership.role}</span>
            </DropdownItem>
          );
        })}
      </Dropdown>
    </>
  );
}

export function Topbar({ onOpenCommandPalette, title }: TopbarProps) {
  const drawerBand = useRoleDrawerBand();
  const toggle = useUiStore((s) => s.toggleSidebar);
  // 15-g P2-7: the burger must REFLECT the drawer state — an
  // always-«فتح» label hid the open/closed state from screen readers.
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const user = useAuthStore((s) => s.user);
  const words = useTenantWords();
  const role = user?.role;
  const institutionName = useAuthStore((s) => s.currentInstitution?.name);
  /* r415: the dead `scrolled` prop is retired. The shell DOM-toggles
   * the .scrolled class on this header from its own scroll listener
   * (AppShell owns the cadence); the prop's only render site passed
   * nothing, and any future caller passing it would have React
   * re-write className and silently erase the manual class. */
  const themeMode = useThemeStore((s) => s.mode);
  const resolved = resolveTheme(themeMode);
  const location = useLocation();
  const navigate = useNavigate();
  const logoutM = useLogout();
  // R305-A4: the sidebar-section context for the title block (null on
  // any path that is not exactly one of this role's nav destinations).
  const navGroupKicker = useNavGroupKicker(role, location.pathname);
  // PRD: students see their college as a quick scope indicator.
  // `/me/profile` is student-only — see StudentScopeChip above for why
  // the request must not fire for the other four roles.
  const meQ = useMe();
  // Governance scope chip — ADMIN/QUALITY users may be university-wide (NULL)
  // or scoped to a single faculty (set). Surfacing this prevents
  // "which college am I admin of?" ambiguity at a glance.
  const scopeFacultyName = (role === 'ADMIN' || role === 'QUALITY')
    ? meQ.data?.scopeFaculty?.name ?? null
    : null;
  const scopeLabel = role === 'QUALITY' ? 'نطاق أخصائي الجودة' : 'نطاق إدارة المؤسسة';
  const [menuOpen, setMenuOpen] = useState(false);
  const userMenuTriggerRef = useRef<HTMLButtonElement>(null);
  /* r420 P4: the full-screen menu's open state lives here beside
   * the trigger that owns it (aria-expanded never lies); the menu
   * itself owns Esc/Tab/focus-return via useFocusTrap. */
  const [fsmOpen, setFsmOpen] = useState(false);
  useEffect(() => { if (drawerBand) setFsmOpen(false); }, [drawerBand]);
  /* r404 W1: the density register — boots from localStorage once per
   * topbar mount; the toggle flips html[data-density] + persists. */
  const [density, setDensity] = useState<Density>(() => initDensity());

  /* r351 A2 (Q1a — the ≤4-control topbar): the visible control set is
   * search · bell · user (the ONE identity element; theme + feedback
   * + logout + profile live inside its menu — the r350 «rail + topbar
   * = two identities / two toggles» defect class dies here). The AI
   * quick-action left the topbar: the sidebar and ⌘K palette still
   * reach it, and the freed seat keeps
   * the topbar under budget at every width. */

  /* r165d (D2): QUALITY/OWNER point at their PERSONAL notifications
   * inbox (/quality/notifications · /owner/notifications — the shared
   * AlertsPage mounted inside their role shells) instead of the
   * operational boards; the boards keep their sidebar homes. */
  const alertsPath =
    role === 'TEACHER' ? '/teacher/alerts' :
    role === 'ADMIN'   ? '/admin/alerts'   :
    role === 'QUALITY' ? '/quality/notifications' :
    role === 'OWNER'   ? '/owner/notifications'   :
    '/student/alerts';

  // Close menu on outside click is handled by the Dropdown primitive
  // (click-outside + Esc + focus return + arrow-key navigation).

  const initials =
    user?.avatarInitials ?? `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`;
  const profilePath =
    role === 'STUDENT' ? '/student/profile' :
    role === 'TEACHER' ? '/teacher/profile' :
    null;

  return (
    /* r410: explicit role="banner" — the topbar renders INSIDE <main>
    (it must stay sticky inside the .content scroll container, so moving
    it out would break the sticky scoping), which strips the implicit
    banner landmark from every authenticated page. The explicit role
    restores the landmark for SR users without touching layout. */
    <header role="banner" className="topbar">
      <button
        type="button"
        className="topbar-mobile-toggle"
        onClick={toggle}
        aria-label={sidebarOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
        aria-expanded={sidebarOpen}
        aria-controls="app-primary-navigation"
      >
        <Icon icon={Menu} size={18} />
      </button>

      {/* 5-B5: tabIndex=-1 makes this the focus-rescue target after
          route changes that orphan focus (AppShell effect) — programmatic
          focus only, never a Tab stop.

          r350 (B1 — the one-title law): the topbar no longer renders
          the page title TEXT. It was the second copy of the same name
          the page's PageHeader h1 already carries (measured live on
          every role: «لوحة التحكم» twice on one screen), and it was the
          source of the small-screen clipping. The block now carries the
          quiet section kicker + the data-scope chips only — the h1 in
          the content is the single visible title, exactly like the
          reference chrome (logo + controls, no title). document.title
          still derives from nav.ts via AppShell's resolveTitle. */}
      <div className="topbar-title" tabIndex={-1}>
        {/* r404 W1: THE BREADCRUMB TRAIL — home › nav-group › page, the
            honest location read (kicker semantics preserved: only a
            nav-exact path carries the group; detail pages fall back to
            home › page). The page's own h1 stays THE title — this is
            the quiet location line, not a second title. */}
        <nav className="r404-crumb" aria-label="مسار الصفحة">
          {role && (
            /* r416: decorative trail-head glyph, NOT a control — the
               r351 topbar budget (≤4 visible controls @1440: search ·
               xp · bell · user) counts anchors, and the home door
               stays the sidebar wordmark. The r404 anchor here pushed
               the measured count to 7 with the density/theme seats. */
            <span className="r404-crumb-home" aria-hidden="true">
              <Icon icon={Home} size={14} />
            </span>
          )}
          {navGroupKicker && (
            <>
              <span className="r404-crumb-sep" aria-hidden>
                <Icon icon={ChevronLeft} size={12} />
              </span>
              <span className="topbar-kicker">{navGroupKicker}</span>
            </>
          )}
          {title && (
            <>
              {navGroupKicker && (
                <span className="r404-crumb-sep" aria-hidden>
                  <Icon icon={ChevronLeft} size={12} />
                </span>
              )}
              <span className="r404-crumb-page" aria-current="page" title={title}>{title}</span>
            </>
          )}
        </nav>
        <div className="topbar-context">
          <InstitutionChip />
          {role === 'STUDENT' && <StudentScopeChip />}
          {scopeFacultyName && !words.provider && (
            <span className="topbar-scope" data-context="faculty" title={`${scopeLabel}: ${scopeFacultyName}`}>
              <span className="visually-hidden">{scopeLabel}: </span>
              {scopeFacultyName}
            </span>
          )}
        </div>
      </div>

      <GlobalSearch onOpenCommandPalette={onOpenCommandPalette} />

      <div className="topbar-actions">
        {/* Mobile gets the same coverage from the drawer's All Sections. */}
        {role && !drawerBand && (
          <button
            type="button"
            className="btn ghost sm topbar-fsm-trigger"
            onClick={() => setFsmOpen((v) => !v)}
            aria-haspopup="dialog"
            aria-expanded={fsmOpen}
            {...(fsmOpen ? { 'aria-controls': 'fullscreen-menu' } : {})}
            aria-label="القائمة الكاملة"
          >
            <Icon icon={Menu} size={18} />
            <span className="topbar-fsm-word" aria-hidden="true">القائمة</span>
          </button>
        )}
        {/* r416: the r404 density/theme quick seats RETIRE from the
            actions cluster (measured 7 visible controls @1440 vs the
            r351 ≤4 budget). Both flips live in the user menu below —
            theme already did; density joins it there. */}
        {/* Mobile-band search entry point (4-A2 P1-3): the pill is
            display:none ≤1200px (r351 A2: the band moved from 920px —
            the pill + six controls did not fit 1024 tablets), so the
            button opens the command palette — the same surface ⌘K
            opens. Hidden >1200px where the pill lives. */}
        {onOpenCommandPalette && (
          <button
            type="button"
            className="topbar-search-toggle"
            onClick={onOpenCommandPalette}
            aria-label="البحث والأوامر"
            title="البحث والأوامر (Ctrl+K)"
            /* Premium-polish a11y: haspopup announces the dialog this
               launches. aria-expanded is deliberately absent (r152a A6
               P3-1): the palette's open state lives in AppShell, so a
               hardcoded aria-expanded="false" kept lying while ⌘K was
               open — an honest launcher attribute beats a frozen one. */
            aria-haspopup="dialog"
          >
            <Icon icon={Search} size={18} />
          </button>
        )}
        {/* r351 A2 (Q1a): the AI quick-action + the standalone theme
            toggle are retired from the actions cluster — the sidebar
            and ⌘K palette reach AI, and the theme
            flip lives in the user menu (the r350 «two toggles on one
            screen» defect dies). Actions budget: search · bell ·
            user (+ the burger on mobile). */}
        {/* r369 slice 02: the collector chip between search and the
            bell — student-only, hidden on the mobile band by CSS. */}
        {role === 'STUDENT' && !words.provider && <StudentXpChip />}
        <NotificationDropdown alertsPath={alertsPath} />

        {user && (
          <div className="topbar-user">
            {/* r380/r382 (axe `label-content-name-mismatch`): the rule
                tokenises the RENDERED text and demands it as a contiguous
                run inside the accessible name. The initials cell and the
                name span abut with no whitespace in the DOM, which axe reads
                as ONE token («أزأحمد») — on the phone band (name hidden)
                only «أز» stays rendered, and the joined name has no such
                token. The explicit space below is load-bearing, not
                cosmetic: it makes the visible run «أز أحمد» word-for-word
                present at desktop AND «أز» a standalone token on phones. */}
            <button
              type="button"
              ref={userMenuTriggerRef}
              className="topbar-user-trigger"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`ملف المستخدم: ${initials} ${user.firstName}`}
            >
              {/* 21-c (A12 P1-2, spillover): was a hand-rolled .avatar
                  span — white initials on the un-gated DB avatarColor
                  (3.21:1 on #4F8EF7, the audit's measured topbar pair).
                  R319 (c1-A · B1b): the shell never forwards the DB
                  avatarColor anymore — the topbar wears the ONE square
                  ink-cell grammar (mono initials on paper + hairline,
                  radius 0), same as the sidebar. The prop stays on the
                  primitive for callers that still pass one. */}
              <span aria-hidden="true">
                <UserAvatar initials={initials} size={30} />
              </span>{' '}
              <span className="topbar-user-name hide-on-mobile">
                {user.firstName}
              </span>
            </button>

            <Dropdown
              open={menuOpen}
              onClose={() => setMenuOpen(false)}
              anchorRef={userMenuTriggerRef}
              placement="end"
              ariaLabel="قائمة حساب المستخدم"
              header={
                <div className="topbar-user-menu-header">
                  <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    {user.firstName} {user.lastName}
                  </div>
                  {/* r351 A2 (Q1a — the ONE identity): the role line the
                      sidebar footer used to carry (its avatar + name
                      block is retired) lives here now — one identity
                      seat, announced once. Same composite-label source
                      as the retired sidebar seat (useMe's teacher
                      profile position). */}
                  <div className="topbar-user-role text-xxs" style={{ marginTop: 'var(--sp-0-5)', color: 'var(--text-secondary)' }}>
                    {displayRoleLabel(user.role, meQ.data?.teacherProfile?.position ?? null, meQ.data?.teacherProfile?.positionFaculty?.name ?? null, words.provider)}
                  </div>
                  {(institutionName || scopeFacultyName || meQ.data?.studentProfile?.faculty?.name) && (
                    <dl className="topbar-account-context">
                      {institutionName && <><dt>المؤسسة</dt><dd>{institutionName}</dd></>}
                      {scopeFacultyName ? (
                        <><dt>{scopeLabel}</dt><dd>{scopeFacultyName}</dd></>
                      ) : !words.provider && meQ.data?.studentProfile?.faculty?.name && (
                        <><dt>الكلّيّة</dt><dd>{meQ.data.studentProfile.faculty.name}</dd></>
                      )}
                    </dl>
                  )}
                  <div className="text-xxs font-mono text-subtle" style={{ marginTop: 'var(--sp-0-5)' }}>
                    {/* r148 (AUDIT-3 M6): البريد بلا bdi قد يعرض بترتيب خاطئ في
                        سياق RTL — نفس عرف ProfilePage/OwnerUsersPage. */}
                    <bdi dir="ltr">{user.email}</bdi>
                  </div>
                </div>
              }
            >
              {profilePath && (
                <DropdownItem onSelect={() => { setMenuOpen(false); navigate(profilePath); }}>
                  <Icon icon={UserIcon} size={16} />
                  ملفي الشخصي
                </DropdownItem>
              )}
              {/* 4-A2 P2-10: the theme item used to leave the menu
                  open (aria-expanded stuck true) while the sibling
                  items closed — match their behavior. */}
              {/* r404 W1: the flip now rides the circular reveal —
                  origin: the identity seat (the menu lives anchored
                  to it). */}
              <DropdownItem onSelect={() => { setMenuOpen(false); setThemeWithReveal(resolved === 'dark' ? 'light' : 'dark', userMenuTriggerRef.current); }}>
                <Icon icon={resolved === 'dark' ? Sun : Moon} size={16} />
                {resolved === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
              </DropdownItem>
              {/* r416: density moved here from the retired r404 quick
                  seat (see the actions cluster note). */}
              <DropdownItem onSelect={() => { setMenuOpen(false); setDensity(toggleDensity()); }}>
                <DensityGlyph compact={density === 'compact'} />
                {density === 'compact' ? 'تبديل إلى كثافة مريحة' : 'تبديل إلى كثافة مضغوطة'}
              </DropdownItem>
              {/* r351 A2 (Q1f): the feedback seat — the floating FAB is
                  retired; the sheet opens from here and from the ⌘K
                  palette (feedbackSeat.ts owns the channel). */}
              <DropdownItem onSelect={() => { setMenuOpen(false); openFeedback(); }}>
                <Icon icon={MessageSquarePlus} size={16} />
                أبلغ عن مشكلة
              </DropdownItem>
              <DropdownSeparator />
              {/* r157 (6A4-4): unified with the Sidebar's logout — the
                  redirect rides onSettled (both success and error
                  paths) so it fires strictly AFTER useLogout's
                  hook-level onSettled has cleared the auth store +
                  query cache. The old click handler navigated to '/'
                  immediately, racing the async POST /auth/logout: the
                  dashboard re-rendered mid-flight and the landing
                  flash replaced whatever the user was looking at. */}
              <DropdownItem
                /* r176e (D-07): pending guard — a double-click used to
                   fire a second POST /auth/logout. */
                disabled={logoutM.isPending}
                onSelect={() => { setMenuOpen(false); logoutM.mutate(undefined, { onSettled: () => navigate('/auth', { replace: true }) }); }}>
                {/* r397 (P4-SHELL-PRIM): the inline `color: var(--c-rose-deep)`
                    lifted into shell/shell.css §13 — same value (--c-rose-deep ≡
                    --danger-ink), the canonical seat name now, and the hover
                    deepen the inline truth could never express. */}
                <span className="topbar-user-logout">
                  <Icon icon={LogOut} size={16} />
                  تسجيل الخروج
                </span>
              </DropdownItem>
            </Dropdown>
          </div>
        )}
      </div>
      {/* r420 P4: the full-screen menu mounts OUTSIDE the actions
          cluster (a portal to <body> anyway) — role groups from the
          same NAV_BY_ROLE the sidebar renders; the context line is
          the role's canonical label. Rendered only for a signed-in
          role (the trigger above carries the same gate). */}
      {role && !drawerBand && (
        <FullScreenMenu
          open={fsmOpen}
          onClose={() => setFsmOpen(false)}
          groups={navFor(role, words.provider)}
          contextLine={roleWord(role, words.provider)}
          onOpenCommandPalette={onOpenCommandPalette}
        />
      )}
    </header>
  );
}

