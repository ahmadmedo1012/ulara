import { Outlet, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
// R305-A4 the reference shell layer — the shell's own r305 treatment, scoped
// here and UNLAYERED by design so it is the cascade's last word after
// polish.css's overrides. Imported ONLY by the shell (the file itself
// is owned by the 2-d CSS agent; this line is the 2-e coordination
// point — main.tsx imports App after its CSS block, so this sheet
// lands after polish.css in the bundle).
import '../../styles/shell/shell.css';
// R319 (C2-G2 · §C3): the shared shell joins the sheet system — the
// 7px drafting frame + the measured paper-grain film + the title-bar
// mono registers + the last radius-0 chrome overrides. Same cascade
// contract as r305-shell.css (unlayered, shell-imported, last word).
import '../../styles/shell/sheet-frame.css';
// R325 (P2.1 · DESIGN.md §R325): the app grammar tokens — --app-*
// (grid/shell chrome, forms, tables, chips, role identity, motion) +
// the .pat-* state primitives (.pat-hatch/.pat-dots/.pat-cross/
// .pat-skeleton/.pat-linegrid). Same cascade contract as the two
// sheets above (unlayered, shell-imported); P2.2/P2.3 consume the
// --app-* seats.
import '../../styles/shared/app-grammar.css';
// R325 (P2.3 · DESIGN.md §R325): the shell grammar itself — the
// active-nav tick/fill-wipe, the role identity seat, the topbar/bottom
// nav conformance rules, the --app-t-page route register, the drawer
// z-run. Last word of the shell cascade (after r325-app.css, unlayered,
// shell-imported — the same house contract).
import '../../styles/shell/chrome.css';
/* R359 (A3) — THE SHEET GRAMMAR: the authenticated product's page
 * language translated from the reference's drawing-sheet grammar —
 * framed sections with registration crosses + [nn] mono indices, the
 * KPI band (hairline-divided huge mono numerals), the data sheet
 * (dense hairline tables → labelled cards ≤640px), callout tags, the
 * live coordinate readout, lateral-rhythm grids, and the §2 page-
 * header/type registers. Same cascade contract as the sheets above:
 * unlayered, shell-imported, last word. */
import '../../styles/shared/r359-grammar.css';
// R325 (P2.5 · DESIGN.md §R325): the INDICATOR sheet — the seven
// measurement instruments of components/patterns/indicators.tsx
// (RulerGauge · SegmentedProgress · MasteryCells · StreakTicks ·
// ScheduleStrip · AttendanceTicks · GradeBars) + the dashboard's
// consumer seats. Same cascade contract (unlayered, shell-imported);
// every ink is currentColor/theme-token, so the instruments are
// theme-proof and deep-band-proof by construction.
import '../../styles/shared/indicators.css';
/* Notifications and the bell mount here; keep their styles off the
   guest entry chunk. */
import '../../styles/notifications.css';
// Shared data surfaces keep their proportions; app-shell owns the chrome.
import '../../styles/landing/r369-app.css';
import '../../styles/shell/app-shell.css';
import './mobile-role-launcher.css';
import { SheetFrame } from './SheetFrame';
import { Sidebar } from './Sidebar';
import { useRoleDrawerBand } from './useRoleDrawerBand';
import { useUiStore } from '../../stores/ui.store';
import { Topbar } from './Topbar';
/* R359 (A3) — the live coordinate readout (the sheet-grammar's mono
 * scroll instrument at the sheet's corner). */
import { CoordReadout } from '../patterns/Sheet';
import { ServerWakePill } from './ServerWakePill';
import { CommandPaletteBody } from './GlobalSearch';
import { CommandPalette } from '../overlays';
import { useThemeSync } from './ThemeToggle';
import { useScrollRestoration } from './useScrollRestoration';
import { useShellFocusVisibility } from './useShellFocusVisibility';
import { PageTransition } from '../motion';
import { PageSkeleton } from '../primitives/States';
import { useAuthStore } from '../../stores/auth.store';
import { useRoleAccent } from '../../hooks/useRoleAccent';
import { useThemeProfileSync } from '../../hooks/useThemeProfileSync';
import { ScrollSpine } from './ScrollSpine';
import { useOnboardingState } from '../../hooks/useOnboardingState';
/* stage2 batch-5 — the onboarding flow + milestone scene are
 * transient overlays, not first-paint content: they render null
 * until their triggers fire, yet their static imports dragged their
 * chunks into the shell graph ahead of the page title. Lazy
 * boundaries (same batch-5 treatment as FeedbackWidget below);
 * each still mounts in the shell and behaves identically. */
const OnboardingFlow = lazy(() =>
  import('../onboarding/OnboardingFlow').then((m) => ({ default: m.OnboardingFlow })),
);
const MilestoneScene = lazy(() =>
  import('../onboarding/MilestoneScene').then((m) => ({ default: m.MilestoneScene })),
);
/* stage2 batch-5 — the feedback seat (the floating report/اقتراح
 * button + its Modal) is NOT first-paint content: at Slow-3G its
 * chunk queued behind the shell graph and delayed the page title
 * past the paint budget. It rides a lazy boundary inside the shell
 * (the r360 AppShell precedent); behavior is identical once loaded. */
const FeedbackWidget = lazy(() =>
  import('../feedback/FeedbackWidget').then((m) => ({ default: m.FeedbackWidget })),
);
import { overlayStack } from '../../lib/overlayStack';
import { useTenantWords } from '../../hooks/useTenantWords';
import { NAV_BY_ROLE, ROLE_HOME, wordFor } from '../../lib/nav';

/* ───────────────────────────────────────────────────────────
   PAGE TITLES — single source: nav.ts (5-B5, A4 P3-1/P3-2)
   ───────────────────────────────────────────────────────────
   Every sidebar destination's topbar/tab title DERIVES from its nav
   label — nav.ts is the one place a route's name lives, so the
   sidebar, the palette quick-actions, the topbar title and
   document.title can no longer drift apart (A4 measured five
   label↔title pairs that had: «الجدول» vs «جدول المحاضرات»,
   «صفحات الكلّيّات» vs «كلّيّات الجامعة», «المسابقات» vs
   «المسابقات الأكاديميّة»…). The manual map below only covers
   routes that are NOT nav destinations; nav-coverage.test.ts pins
   the drift guard — a manual row that shadows a nav item fails the
   suite, and a route linked by two roles with two labels fails it
   too. */
const NAV_TITLES: Record<string, string> = {};
for (const groups of Object.values(NAV_BY_ROLE)) {
  for (const group of groups) {
    for (const item of group.items) NAV_TITLES[item.to] = item.label;
  }
}

// The static <title> from index.html — restored whenever the shell
// unmounts (see the document.title effect in AppShell).
// r177 (Phase 1 brand neutrality): university co-branding dropped.
const DOC_TITLE_BASE = 'أُلارا · نظام تشغيل المؤسسة التعليمية';

const PAGE_TITLES: Record<string, string> = {
  // Folded out of the student sidebar (A4 P2-1) — still a real surface
  // one click from /colleges (the leaderboard CTA), so it keeps a title.
  '/colleges/leaderboard': 'منافسة الكلّيّات',
  // Reached from the catalogue, only when there is something to apply for.
  '/student/open-runs': 'دورات مفتوحة للتسجيل',
  // Providers only, reached from the courses page.
  '/admin/run-report': 'الدفعات والحضور',
  /* R320 cycle-3 (PAGES-GAP P2-3/4/5): the routed error sheets — the
     same titles the pages' own usePageTitle calls set; the map carries
     them so resolveTitle() never falls to the generic fallback. */
  '/500': 'خطأ في الخادم',
  '/403': 'غير مصرّح',
  '/maintenance': 'صيانة دورية',
  /* r352 — the Institutional Operating Workspace's static sections.
     The workspace root (/institution) rides NAV_TITLES (the nav entry
     «مساحة العمل المؤسسية»); these are the rail's own sections. */
  '/institution/organization': 'الهيكل التنظيمي',
  '/institution/people': 'الأفراد والكوادر',
  '/institution/positions': 'المناصب والتعيينات',
  '/institution/access': 'الصلاحيات والأدوار',
  '/institution/audit': 'سجل التدقيق',
  '/institution/councils': 'المجالس واللجان',
  '/institution/programs': 'البرامج والخطط الدراسية',
  '/institution/training': 'التدريب العملي',
  '/institution/students': 'الطلاب والمتدربون',
  '/institution/quality': 'الجودة والاعتماد',
  '/institution/licenses': 'التراخيص والتفتيش',
  '/institution/facilities': 'المعامل والموارد',
  '/institution/research': 'البحث العلمي المؤسسي',
};

const DYNAMIC_TITLES: Array<[RegExp, string]> = [
  [/^\/student\/courses\/[^/]+$/,            'تفاصيل المقرّر'],
  [/^\/student\/lectures\/[^/]+$/,           'مشغّل المحاضرة'],
  [/^\/vision\/[^/]+$/,                      'ابتكار قادم'],
  [/^\/document\/[^/]+$/,                    'عارض المستندات'],
  [/^\/training\/[^/]+\/lesson\/[^/]+$/,     'درس تدريبي'],
  [/^\/training\/[^/]+$/,                    'مسار تدريبي'],
  [/^\/teacher\/intelligence\/[^/]+$/,       'تفاصيل المقرّر'],
  [/^\/teacher\/exams\/[^/]+$/,             'بنك الأسئلة والاختبارات'],
  /* A4 P2-5: this one route hosts FOUR states — pre-start («هل أنت
     مستعد للبدء؟»), a live attempt, the result screen, and the
     already-completed screen. The shell resolves titles from the
     pathname alone, so it cannot know an exam is running — the old
     «اختبار جارٍ» asserted exactly that on the pre-start and result
     screens (anxiety-inducing copy the page contradicts). The neutral
     section title never lies in any state. */
  [/^\/student\/online-exams\/[^/]+$/,       'اختبار إلكتروني'],
  [/^\/admin\/permissions\/[^/]+$/,          'إدارة الصلاحيات'],
  /* r181 (phase-8 owner setup): the institution's academic-setup
     context — the title names the SECTION, not the institution (the
     h1 on the page itself carries the institution's name). */
  [/^\/owner\/institutions\/[^/]+$/,         'إعداد مؤسسة'],
  [/^\/colleges\/[^/]+$/,                    'كلّيّة'],
  [/^\/competitions\/[^/]+$/,                'مسابقة'],
  /* r352 — the institutional detail routes (the page's own h1 carries
     the entity's name; the tab names the section). */
  [/^\/institution\/appointments\/[^/]+$/,                'سجل تعيين'],
  [/^\/institution\/people\/[^/]+$/,                       'ملف فرد'],
  [/^\/institution\/councils\/[^/]+\/meetings\/[^/]+$/,  'اجتماع مجلس'],
  [/^\/institution\/councils\/[^/]+$/,                    'مجلس أو لجنة'],
  [/^\/institution\/programs\/[^/]+$/,                    'برنامج'],
  [/^\/institution\/facilities\/[^/]+$/,                  'منشأة'],
  [/^\/institution\/research\/[^/]+$/,                    'مشروع بحثي'],
];

export function resolveTitle(pathname: string): string {
  // Nav destinations first — nav.ts is the single source (NAV_TITLES);
  // the manual map only carries non-nav surfaces.
  const exact = NAV_TITLES[pathname] ?? PAGE_TITLES[pathname];
  if (exact) return exact;
  for (const [pattern, title] of DYNAMIC_TITLES) {
    if (pattern.test(pathname)) return title;
  }
  // 4-A14 P2-1: the fallback used to name the demo university — the
  // university platform, not the product. The product is «أُلارا».
  return 'أُلارا';
}

/* ───────────────────────────────────────────────────────────
   ENTITY-NAME TITLES (r183-B6, A4 P3-4)
   ───────────────────────────────────────────────────────────
   The guests already get payload names in their tabs (useDocTitle in
   CollegePages / VisionPages / CompetitionsPages) while every AUTHED
   entity page resolved to its DYNAMIC_TITLES pattern — «تفاصيل
   المقرّر · أُلارا» for BOTH «هندسة البرمجيات» and «قواعد البيانات».
   This hook is the authed half of that contract: the page hands its
   resolved entity name up and the tab (plus history entries / SR
   announcements, WCAG 2.4.2) names the thing, not the pattern.

   Same stomp-avoidance contract as the guest useDocTitle: the shell's
   pathname-title effect is the PARENT effect — it runs after the
   page's effect in the same commit, so a direct write would be
   stomped. The 0ms macrotask schedules after every effect in the
   commit and the entity title survives. A null/undefined name (query
   pending, unknown id) writes nothing — the shell's own resolution
   owns the tab then, exactly like the guest variant. */
export function useEntityPageTitle(entityName?: string | null): void {
  useEffect(() => {
    if (!entityName) return;
    const set = window.setTimeout(() => {
      document.title = `${entityName} · أُلارا`;
    }, 0);
    return () => window.clearTimeout(set);
  }, [entityName]);
}

/* ───────────────────────────────────────────────────────────
   THEME TRANSITION — retired in r404 W1: the MutationObserver guard
   started the View Transition AFTER the DOM had already flipped
   (old and new snapshots identical — a silent no-op). The circular
   reveal now lives in components/layout/themeReveal.ts, where the
   store write runs INSIDE the transition callback and the circle
   grows from the pressed control.
   ─────────────────────────────────────────────────────────── */

export function AppShell({ children }: { children?: ReactNode }) {
  useThemeSync();
  useThemeProfileSync();
  useRoleAccent();
  // (useLayoutMetrics deleted in wave 7-b — audit 0-c P2-6: it wrote
  // --measured-sidebar-w/--measured-topbar-h on <html> that zero CSS/TSX
  // consumers ever read; dead code under the no-dead-code floor.)

  const {
    shouldAutoStart: onboardingShouldAutoStart,
    isOpen: onboardingOpen,
    open: openOnboarding,
  } = useOnboardingState();
  const location = useLocation();
  const role = useAuthStore((s) => s.user?.role);
  // A13 P1-1: auto-start ONLY on the role's home route. The old effect
  // ran on every shell mount, so a deep-linked task (shared lecture
  // URL, emailed exam link) was greeted by a focus-trapped modal +
  // scroll lock before the user could do the one thing they came for.
  // The tour's copy is dashboard-centric ("لوحة يومك") and the
  // sidebar replay («عرض الجولة») stays the durable invitation
  // elsewhere. The once-guard matters now that the wiring actually
  // works: without it, skipping the tour would re-open it during the
  // window before the me-refetch lands — and it must only arm on the
  // home route, so arriving at the dashboard LATER in the same
  // session still shows the tour once.
  const isRoleHome = role != null && location.pathname === ROLE_HOME[role];
  const onboardingAutoStarted = useRef(false);
  useEffect(() => {
    if (onboardingAutoStarted.current) return;
    if (!isRoleHome) return;
    if (!onboardingShouldAutoStart || onboardingOpen) return;
    onboardingAutoStarted.current = true;
    openOnboarding();
  }, [isRoleHome, onboardingShouldAutoStart, onboardingOpen, openOnboarding]);

  /* r369 tone: the per-button «tap» sound seat is retired (a click
     sound on every press reads as a game). Sound stays opt-in and
     limited to the success «confirm». */

  const { provider } = useTenantWords();
  const title = wordFor(resolveTitle(location.pathname), provider);
  /* r324 X10 — the sheet-code ambient context is RETIRED with the
     `SHEET S-01 · …` identity lines: coordinates/revision tags are
     not content. */
  const contentRef = useRef<HTMLDivElement>(null);

  // The toast portal is outside the shell. On the live exam only, give
  // it the actual fixed action bar bounds (including wrapping and the
  // home indicator) so feedback cannot take the submit button's seat.
  useEffect(() => {
    const content = contentRef.current;
    if (!content || !/^\/student\/online-exams\/[^/]+\/?$/.test(location.pathname)) return;
    const root = document.documentElement;
    const media = window.matchMedia('(max-width: 920px)');
    const visual = window.visualViewport;
    const header = content.closest('main')?.querySelector('.topbar');
    let bar: HTMLElement | null = null;
    let rail: HTMLElement | null = null;
    let frame = 0;
    const clear = () => {
      root.style.removeProperty('--exam-toast-seat');
      root.style.removeProperty('--exam-toast-room');
    };
    const measure = () => {
      frame = 0;
      if (!bar || !media.matches) { clear(); return; }
      const viewportTop = visual?.offsetTop ?? 0;
      const viewportBottom = viewportTop + (visual?.height ?? window.innerHeight);
      const headerEnd = header?.getBoundingClientRect().bottom ?? 0;
      // In the compact rail band the question map shares the only row.
      // Restrict the toast scrollport so it never paints over that row.
      const railEnd = rail && getComputedStyle(rail).getPropertyValue('--oex-compact-rail').trim() === '1'
        ? headerEnd + rail.getBoundingClientRect().height
        : headerEnd;
      const start = Math.max(viewportTop, railEnd);
      const end = Math.min(bar.getBoundingClientRect().top, viewportBottom);
      root.style.setProperty('--exam-toast-seat', `${Math.max(0, window.innerHeight - end)}px`);
      root.style.setProperty('--exam-toast-room', `${Math.max(0, end - start)}px`);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(measure); };
    const resizing = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    if (header) resizing?.observe(header);
    const findBar = () => {
      const next = content.querySelector<HTMLElement>('.r321x-taker .oex-submit-bar');
      const nextRail = content.querySelector<HTMLElement>('.r321x-taker .oex-bar');
      if (next !== bar) {
        if (bar) resizing?.unobserve(bar);
        bar = next;
        if (bar) resizing?.observe(bar);
      }
      if (nextRail !== rail) {
        if (rail) resizing?.unobserve(rail);
        rail = nextRail;
        if (rail) resizing?.observe(rail);
      }
      schedule();
    };
    // Pre-start, active attempt, and results use the same URL.
    const changes = new MutationObserver(findBar);
    changes.observe(content, { childList: true, subtree: true });
    visual?.addEventListener('resize', schedule);
    visual?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    findBar();
    return () => {
      changes.disconnect();
      resizing?.disconnect();
      visual?.removeEventListener('resize', schedule);
      visual?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
      clear();
    };
  }, [location.pathname]);


  /* 15-g P2-3: SPA navigations never touched document.title — the
     static <title> from index.html lived forever, so screen-reader
     users (and browser tabs / history entries) got no page-change
     signal on client-side routes. Mirror the topbar's resolved
     per-route title into the tab, restoring the static platform
     title when the shell unmounts (the logout redirect lands on
     /auth, which owns no title logic of its own). The fallback title
     resolves to the full platform title (4-A14 P2-1) — appending the
     suffix would read «أُلارا · أُلارا». */
  useEffect(() => {
    document.title = title === 'أُلارا' ? DOC_TITLE_BASE : `${title} · أُلارا`;
    return () => {
      document.title = DOC_TITLE_BASE;
    };
  }, [title]);

  /* r152j (A7 #1): every role's dashboard pulls charts + chartTheme
     (~75-95KB gz) AFTER the post-login navigation — the fetch lands on
     the critical path of the most common navigation in the app (slow
     Libyan mobile networks doubly so). Warm it during shell idle: the
     dynamic import fetches the chunk and runs its module init once
     (Chart.register is idempotent and the theme observer is a
     singleton by design); the later dashboard mount reuses the warm
     module. Production only — dev has no chunk splitting to warm. */
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    // Feature-detect without optional chaining: the DOM lib types
    // requestIdleCallback as always-defined, so `?.bind()` + a truthy
    // check trip TS2774. A typeof guard narrows honestly.
    const ric =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback.bind(window)
        : undefined;
    const warm = () => { void import('../../lib/chartTheme').catch(() => undefined); };
    const idleId = ric ? ric(warm, { timeout: 4000 }) : window.setTimeout(warm, 2500);
    return () => {
      if (ric) window.cancelIdleCallback(idleId as number);
      else window.clearTimeout(idleId as number);
    };
  }, []);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    let raf = 0;
    /* r387 P: `.is-scrolling` on the scroller while it moves (and 160ms
     * after); the ambient infinite loops (owner live pulse / health dots)
     * pause under it, so style work for them is off the scroll frames and
     * they resume from the same phase. Toggled only on start/stop. */
    let scrollingTimer = 0;
    const markScrolling = () => {
      if (!el.classList.contains('is-scrolling')) el.classList.add('is-scrolling');
      window.clearTimeout(scrollingTimer);
      scrollingTimer = window.setTimeout(() => el.classList.remove('is-scrolling'), 160);
    };
    const onScroll = () => {
      markScrolling();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        /* r387 P: a DOM class toggle, not React state. The state version
         * re-rendered the whole shell on the first scrolled frame (a 60-80ms
         * task at 4x CPU on /student/dashboard; removing the update took
         * long tasks per run from 2 to 0). The class is the same one Topbar
         * rendered. */
        document.querySelector('.topbar')?.classList.toggle('scrolled', el.scrollTop > 4);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
      window.clearTimeout(scrollingTimer);
      el.classList.remove('is-scrolling');
    };
  }, []);

  // Reset the topbar's scrolled-shadow state on route change. Scroll
  // position itself is handled by useScrollRestoration below — back/
  // forward navigation restores the previous position; PUSH/REPLACE
  // scrolls to top.
  useEffect(() => {
    document.querySelector('.topbar')?.classList.remove('scrolled');
  }, [location.pathname]);

  /* ── Focus rescue after navigation (5-B5, A4 §7) ──────────────────
     Clicking a desktop sidebar link keeps focus on the link, a drawer
     link returns it to the burger (the containment effect's
     restore-on-close), and a palette navigation returns it to the
     opener — all live-measured, none orphaned. The paths that DO drop
     focus on document.body are unmounting triggers and redirect
     routes (guard bounces, /admin/analysis → reports). A body-focused
     SPA route change is silent for keyboard + SR users — nothing
     announces the new page. When focus was orphaned, move it to the
     topbar page title (tabindex=-1, Topbar.tsx): programmatic focus on
     a -1 target shows no focus ring, and the focus itself + the
     document.title effect give SR users the page-change signal. The
     first mount is skipped (cold loads keep the natural focus order —
     the skip link stays the first Tab stop). */
  const prevPathname = useRef<string | null>(null);
  useEffect(() => {
    const isFirstRun = prevPathname.current === null;
    const changedRoute = prevPathname.current !== location.pathname;
    prevPathname.current = location.pathname;
    if (isFirstRun || !changedRoute) return;
    const active = document.activeElement;
    const focusOrphaned = active === document.body || (active !== null && !document.contains(active));
    if (!focusOrphaned) return;
    const titleEl = document.querySelector<HTMLElement>('.topbar-title');
    titleEl?.focus({ preventScroll: true });
  }, [location.pathname]);

  useScrollRestoration(contentRef);
  useShellFocusVisibility(contentRef, location.key);

  /* ── Command palette (4-A2 P2-8 + P1-3, wave 21-a) ──────────────
     ⌘K / Ctrl+K opens the palette shell-wide — every role, every
     viewport (on ≤920px it is THE search surface: the pill is
     display:none and the topbar search button routes here). The chord
     toggles: pressing it while the palette is open closes it. While
     any OTHER overlay layer owns the screen (drawer, modal, dropdown,
     notif panel) the chord is inert — the same contract GlobalSearch's
     old ⌘K binding honored (11-e P1-6), now owned in exactly one
     place so the two listeners can never fight over a press. */
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [drawerPalette, setDrawerPalette] = useState<{ navigate: (href: string) => void; afterClose: (action: () => void) => void } | null>(null);
  const drawerBand = useRoleDrawerBand();
  const drawerOpen = useUiStore((s) => s.sidebarOpen);
  /* 5-B5 (A4 P2-3): every open remounts the body fresh — the palette's
     delayed unmount kept the previous instance (and its query) alive
     through the exit window, so reopening within it resurrected the
     stale term (measured «zzzzqqد. أحمد»). */
  const [paletteSeq, setPaletteSeq] = useState(0);
  const closePalette = () => setPaletteOpen(false);
  const openPalette = () => {
    setDrawerPalette(null);
    setPaletteSeq((s) => s + 1);
    setPaletteOpen(true);
  };
  const openDrawerPalette = (navigate: (href: string) => void, afterClose: (action: () => void) => void) => {
    setDrawerPalette({ navigate, afterClose });
    setPaletteSeq((s) => s + 1);
    setPaletteOpen(true);
  };
  /* Ref mirror so the document-level chord can read the open state
     without re-registering (and without the functional-setState form,
     which cannot bump paletteSeq atomically with the open). */
  const paletteOpenRef = useRef(false);
  useEffect(() => {
    paletteOpenRef.current = paletteOpen;
  }, [paletteOpen]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      /* r415: e.code first — e.key is LAYOUT-DEPENDENT, and this is an
       * Arabic-first product: on the Arabic keyboard the ⌘/Ctrl+K
       * chord types ك, so `e.key !== 'k' && e.key !== 'K'` refused it
       * and the palette's headline chord silently did not exist for
       * Arabic typists. e.code is the physical key; the e.key checks
       * stay for engines without a code. */
      if (e.code !== 'KeyK' && e.key !== 'k' && e.key !== 'K') return;
      e.preventDefault();
      if (paletteOpenRef.current) {
        setPaletteOpen(false); // toggle: the palette itself owns the open state
        return;
      }
      if (!overlayStack.isEmpty()) return; // another layer owns the screen
      setDrawerPalette(null);
      setPaletteSeq((s) => s + 1); // fresh body per open (5-B5)
      setPaletteOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className="has-shell">
        {/* Skip-to-content link — WCAG 2.4.1. Visually hidden until focused
            (styles in base.css + polish.css, class-based). Target the
            focusable content after the topbar so the next Tab bypasses
            the repeated chrome as well as the sidebar. */}
        <a href="#main-content" className="skip-link">
          تخطَّ إلى المحتوى الرئيسي
        </a>
        <SheetFrame />
        {/* R359 (A3): the coordinate readout — reads the .content
            scroller (the app's one scroll container), desktop only. */}
        <CoordReadout />
        {/* r378 WP1 (D04): the shared scroll spine replaces the retired
            ScrollProgress bar — same seat (a signal line over the sticky
            topbar), the landing's engine (layout/scrollEngine), plus the
            numbered section index on long pages. Reads `.content`; the
            chip rides above the phone dock (shell variant). */}
        <ScrollSpine variant="shell" mode="scroll" targetRef={contentRef} />
        <Sidebar paletteAbove={paletteOpen && drawerPalette !== null} onOpenDrawerPalette={openDrawerPalette} />
        <main className="main" id="main" tabIndex={-1}
          aria-hidden={(drawerBand && drawerOpen) || undefined}
          ref={node => { if (node) node.inert = drawerBand && drawerOpen; }}>
          {/* r378 WP1: ScrollProgress retired — the ScrollSpine above
              owns the progress line for the .content scroller (one
              rAF-throttled listener, DOM-direct fill). */}
          {/* r404 W1: the breadcrumb drinks the resolved title —
              nav.ts stays the single source of page names. */}
          <Topbar title={title} onOpenCommandPalette={openPalette} />
          {/* WCAG 2.1.1 / axe scrollable-region-focusable: `.content` is
              the app's ONLY scroll container (body never scrolls — see
              layout.css's note on the .content listeners), so keyboard
              users had no way to arrow-scroll it. tabindex=0 puts the
              region in the natural tab order (after the topbar, before
              the page's own controls); the universal :focus-visible ring
              in motion.css covers [tabindex]:not([tabindex="-1"]) — no
              bespoke focus CSS needed. Mouse clicks focus the region
              without a ring (:focus:not(:focus-visible) rule, base.css). */}
          <div
            className="content"
            id="main-content"
            ref={contentRef}
            tabIndex={0}
            role="region"
            aria-label="المحتوى الرئيسي"
          >
            <PageTransition>
              <div className="content-inner">
                {/* Inner Suspense boundary (11-e P1-1): the only boundary
                    used to sit above <Routes>, so the first navigation to
                    each lazy chunk unmounted the whole shell — sidebar,
                    and topbar state died with it. A boundary here
                    swaps a page-shaped skeleton into the content track
                    while the chrome (and its scroll/dropdown state)
                    persists. The root boundary in App.tsx still covers
                    the shell chunk itself. */}
                <Suspense fallback={<PageSkeleton />}>
                  {children ?? <Outlet />}
                </Suspense>
              </div>
            </PageTransition>
          </div>
        </main>
        <ServerWakePill />
        <Suspense fallback={null}>
          <OnboardingFlow />
        </Suspense>
        <Suspense fallback={null}>
          <MilestoneScene />
        </Suspense>
        {/* r323 B3.6 — the floating feedback seat (the modal rides the
            shared Modal overlay). */}
        <Suspense fallback={null}>
          <FeedbackWidget />
        </Suspense>
        <CommandPalette open={paletteOpen} onClose={closePalette} ariaLabel="لوحة الأوامر والبحث" overRoleDrawer={drawerPalette !== null}>
          <CommandPaletteBody key={paletteSeq} onClose={closePalette} onDrawerNavigate={drawerPalette?.navigate} onDrawerAction={drawerPalette?.afterClose} />
        </CommandPalette>
      </div>
    </>
  );
}

/* r183-B6 (A4 P2-1): the cross-role deny used to swap the page under
   the user with ZERO feedback — a student deep-linking /admin/dashboard
   landed on their own dashboard with no explanation of what just
   happened. One info toast at deny time names the cause and the
   destination («أُعيدك إلى لوحتك»). The ref guard keeps it exactly
   ONE toast per visit: React StrictMode double-invokes mount effects
   in dev, and the ref survives that simulated cycle, so the second
   invocation is a no-op. The <Navigate state> carries deniedFrom for
   any landing surface that later wants the breadcrumb; the redirect
   itself stays `replace` — browser back returns to the page BEFORE
   the denied one (recorded in App-routes.test.tsx). */
/* r360 F1 — ProtectedRoute (+ its denied-role notice) moved to its own
   module (components/layout/ProtectedRoute.tsx): App.tsx needs the guard
   statically, but this file's shell tree must stay lazy. */

/* (HydrateMe deleted in wave 16-E3 — 15-f FE-3 / 15-d P1-4: it was
   never rendered anywhere; every consumer calls useMe() directly.) */
