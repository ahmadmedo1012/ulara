/**
 * Global in-app search + the ⌘K command-palette body.
 *
 * Pattern:
 *  - Debounced query key (300ms) on the shared TanStack cache — identical
 *    re-searches are served without refetching, and the AbortController
 *    TanStack hands the queryFn rides on the raw GET, so a superseded
 *    keystroke's request is aborted instead of racing the newer term
 *    (15-e P1-3 + 15-d P2-8; clearing the query simply disables the
 *    query, so the loading state can never stick the way the old manual
 *    effect's cancelled-flag path could)
 *  - Autocomplete dropdown — never reload the page
 *  - "No results" with helpful suggestions; a failed fetch renders a
 *    retryable error row, never a fake "no results"
 *  - Combobox ARIA (15-g P1-1): input role="combobox" + aria-expanded /
 *    aria-controls / aria-activedescendant, listbox → group → option
 *    roles with stable ids, and a visually-hidden live region announcing
 *    the Arabic result count once loading settles
 *  - Keyboard nav: ↑/↓ to move, Enter to open, Esc to close
 *  - "/" focuses the search pill when CSS displays it; otherwise it
 *    opens the command palette (4-A2 P1-3).
 *    ⌘K/Ctrl+K opens the command palette shell-wide (AppShell owns the
 *    chord — wave 21-a wiring of 4-A2 P2-8).
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, X, ArrowLeft, Sun, Moon, CornerDownLeft, MessageSquarePlus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from '../Icon';
import { EmojiIcon } from '../EmojiIcon';
import { Illustration as MkIllustration } from '../illustrations/Illustration';
import { api, unwrap } from '../../lib/api';
import { withInstitutionScope } from '../../lib/queryClient';
import { matchesQueryTokens, rankPaletteActions } from '../../lib/search';
import { useAuthStore, useInstitutionScope } from '../../stores/auth.store';
import { useThemeStore, resolveTheme } from '../../stores/theme.store';
import { gateCollegeAccent } from '../../lib/theme';
import { useUiStore } from '../../stores/ui.store';
import { useTenantWords } from '../../hooks/useTenantWords';
import { navFor } from '../../lib/nav';
import { overlayStack } from '../../lib/overlayStack';
// r351 A2 (Q1f): the palette's feedback door (the FAB is retired).
import { openFeedback } from '../feedback/feedbackSeat';

/* ── Focus-trapped overlay guard (11-e P1-6) ─────────────────────
   ⌘K and "/" must never steal focus while a modal / sheet /
   lightbox / command palette is open: their focus traps guard Tab
   and Escape, not programmatic focus moves, so the input would
   land behind the modal scrim and this dropdown would render
   underneath it.

   Two signals, OR'd so either can veto:
   1. The overlay-stack platform (lib/overlayStack, batch 12-14) —
      any registered open layer (incl. anchored dropdowns) owns the
      keyboard. r415: resolved through a plain static import — the
      coordination-era eager import.meta.glob indirection (kept while
      batch 12-14 might not have merged) is long retired; AppShell
      imports the same module singleton directly, and the registry
      identity is what the shortcut-guard test pins.
   2. DOM fallback: any live [aria-modal="true"] dialog — the marker
      every focus-trapped overlay renders, and the only signal that
      also covers the exit-animation window after a modal starts
      closing but is still mounted. */

function focusTrappedOverlayOpen(): boolean {
  if (!overlayStack.isEmpty()) return true;
  return document.querySelector('[aria-modal="true"]') !== null;
}

// Leave candidate selection/confirmation to the IME, including engines
// that report keyCode 229 at a composition boundary instead of isComposing.
function isImeKey(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229;
}

/* r415: the search-hit accent gate — the DB-sourced themeColor is a
 * REAL colour on a real surface, so it is gated for contrast per
 * active theme exactly like college accents and avatar inks
 * (A12 P1-2). A hex that cannot clear the surface falls back to the
 * royal accent instead of painting an unreadable icon in either
 * theme. One helper shared by the pill's rows and the palette body
 * (the twin inline blocks were a jscpd clone). */
const gatedHitAccent = (hit: SearchHit, theme: 'light' | 'dark'): string =>
  (hit.themeColor != null ? gateCollegeAccent(hit.themeColor, theme, 3) : null)
  ?? 'var(--accent)';

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  iconEmoji?: string | null;
  themeColor?: string | null;
  href: string;
}
interface SearchResults {
  courses: SearchHit[];
  lectures: SearchHit[];
  papers: SearchHit[];
  tracks: SearchHit[];
}

const SECTION_LABEL: Record<keyof SearchResults, string> = {
  courses: 'مقررات',
  lectures: 'محاضرات',
  papers: 'بحوث منشورة',
  tracks: 'مسارات تدريب',
};

/* SR option-count announcement, Arabic counted-noun rules: 0 → none,
   1 → singular, 2 → dual, 3–10 → plural, 11+ → singular again.
   Latin digits per the platform's ar-LY numeral convention. Both
   surfaces (pill + palette) list actions and results in ONE listbox,
   so both count «خيارات» (5-B5, A4 P2-4 — the pill used to count
   «نتائج» only, silently ignoring its own action rows). */
function optionsCountAr(n: number): string {
  if (n === 0) return 'لا توجد خيارات';
  if (n === 1) return 'خيار واحد';
  if (n === 2) return 'خياران';
  if (n <= 10) return `${n} خيارات`;
  return `${n} خياراً`;
}

export function GlobalSearch({ onOpenCommandPalette }: { onOpenCommandPalette?: () => void } = {}) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const role = useAuthStore((s) => s.user?.role);
  const words = useTenantWords();
  const themeMode = useThemeStore((s) => s.mode);
  const resolvedTheme = resolveTheme(themeMode);

  const dismissSearch = useCallback(() => {
    setOpen(false);
    // Reset the term so the next search starts fresh (5-B5, A4 P2-3).
    setQuery('');
    setDebounced('');
  }, []);

  useLayoutEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    // The shared topbar stays mounted on Back/Forward. Drop its previous
    // selection before the new page paints, without moving focus.
    dismissSearch();
    setActiveIdx(0);
  }, [pathname, dismissSearch]);

  // Debounce the query
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  /* Live on the shared query cache (15-d P2-8): the debounced term is
     the query key, the ≥2-char gate enables it, and the AbortController
     TanStack passes the queryFn rides on the raw GET (15-e P1-3) — a
     superseded request is aborted instead of burning the socket, and
     clearing the query disables the query outright, so `loading` can
     never stick. Cache freshness + the retry policy come from the
     shared client defaults; a failed fetch renders a retryable error
     row, never a fake "no results". Institution-scoped hits must not
     reuse another institution's cache entry when a refetch fails. */
  const institutionScope = useInstitutionScope();
  const queryPending = query.trim() !== debounced;
  const enabled = debounced.length >= 2;
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: withInstitutionScope(['search', 'global', debounced], institutionScope),
    enabled,
    queryFn: ({ signal }) =>
      unwrap<SearchResults>(
        api.get(`/search/global?q=${encodeURIComponent(debounced)}`, { signal }),
      ),
  });
  /* isPending covers the one-render gap between a key change and the
     fetch actually starting (status pending, fetchStatus idle) — without
     it the empty-state branch would flash for a frame before the
     shimmer. The manual effect had the same gap; the query layer lets
     us close it. */
  // Hide the old query's options while the input is already showing a
  // replacement, or while loading hides cached rows. The same list
  // drives the keyboard, click and ARIA seats.
  const loading = queryPending ? query.trim().length >= 2 : enabled && (isFetching || isPending);
  const results = queryPending || loading ? null : data ?? null;
  const showRetry = !queryPending && enabled && !loading && isError && !results;

  // Flatten for keyboard nav
  const flatHits = useMemo(() => {
    if (!results) return [];
    return [
      ...results.courses,
      ...results.lectures,
      ...results.papers,
      ...results.tracks,
    ];
  }, [results]);

  /* 5-B5 (A4 P2-4): the pill answers with the SAME quick-action source
     the palette uses (NAV_BY_ROLE). Queries the live index can't answer
     («اختبار»/«محاضرة» — no people/competitions rows server-side) used
     to dead-end here while ⌘K answered with nav actions; both surfaces
     now speak with one voice. 5-C4 (A10 P2-4): the filter runs the
     word-level matcher — multiword queries match word-order-free
     (same predicate as the palette below; one matcher, three
     surfaces). */
  const navActions = useMemo(() => {
    if (!role || !debounced || queryPending || loading) return [];
    return navFor(role, words.provider)
      .flatMap((g) => g.items)
      .filter((item) => matchesQueryTokens(item.label, debounced));
  }, [role, debounced, queryPending, loading, words.provider]);

  /* One flat keyboard order across both sources — actions first, then
     live results (the palette's order, so ↑/↓ behave identically in
     both surfaces). */
  const flatOptions = useMemo(
    () => [
      ...navActions.map((item) => ({ kind: 'action' as const, to: item.to })),
      ...flatHits.map((hit) => ({ kind: 'hit' as const, href: hit.href })),
    ],
    [navActions, flatHits],
  );

  /* r299: reset on the list's IDENTITY, not its length — the length key
     left the highlight stuck mid-list when a new query returned the same
     option count (different items, stale activeIdx), and the length
     transition could also fire BETWEEN ArrowDown presses as async
     results landed (live-measured: identical ↓↓+Enter sequences
     activating different rows run-to-run). Any list change re-seeds the
     active row at 0 — the deterministic combobox contract. */
  useEffect(() => { setActiveIdx(0); }, [flatOptions]);

  // CSS owns which search surface is visible. Read the pill's display
  // at the shortcut event instead of maintaining a second breakpoint.
  // AppShell owns Ctrl+K; neither shortcut may bypass a focus trap.
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (focusTrappedOverlayOpen()) return;
      const target = e.target as HTMLElement | null;
      const inTextField =
        ['INPUT', 'TEXTAREA'].includes(target?.tagName ?? '') ||
        target?.isContentEditable === true;
      /* r415: e.code first — e.key is LAYOUT-DEPENDENT, and this is an
       * Arabic-first product: on the Arabic keyboard the physical /
       * key types ض, so `e.key === '/'` never matched and the app's
       * headline shortcut silently did not exist for Arabic typists.
       * e.code is the physical key; the e.key check stays for engines
       * without a code. */
      if ((e.code === 'Slash' || e.key === '/') && !inTextField) {
        e.preventDefault();
        if (containerRef.current && getComputedStyle(containerRef.current).display === 'none') {
          onOpenCommandPalette?.();
          return;
        }
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onOpenCommandPalette]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const onRecoveryKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    // Return focus before dismissal removes the focused recovery button.
    inputRef.current?.focus({ preventScroll: true });
    dismissSearch();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      dismissSearch();
      inputRef.current?.blur();
      return;
    }
    /* Tab dismisses ordinary results, but leaves Retry and empty-search
       suggestions in the Tab sequence until focus leaves the search. */
    if (e.key === 'Tab') {
      if (showDropdown && !hasRecoveryControls) setOpen(false);
      return;
    }
    if (!showDropdown || !flatOptions.length || isImeKey(e.nativeEvent)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const len = flatOptions.length;
      const next = e.key === 'ArrowDown' ? (activeIdx + 1) % len : (activeIdx - 1 + len) % len;
      setActiveIdx(next);
      /* r410: the active row scrolls into view — the pill clipped every
         row past the fold (overflow was hidden; the palette twin always
         scrolled), so aria-activedescendant pointed at invisible rows. */
      requestAnimationFrame(() => {
        document
          .getElementById(`${listboxId}-opt-${next}`)
          ?.scrollIntoView({ block: 'nearest' });
      });
    } else if (e.key === 'Enter' && flatOptions[activeIdx]) {
      e.preventDefault();
      const opt = flatOptions[activeIdx]!;
      goTo(opt.kind === 'action' ? opt.to : opt.href);
    }
  };

  const goTo = (href: string) => {
    setOpen(false);
    setQuery('');
    setDebounced('');
    navigate(href);
  };

  const runSuggestedQuery = (term: string) => {
    // The empty-state buttons disappear as soon as the query changes.
    inputRef.current?.focus({ preventScroll: true });
    setQuery(term);
  };

  const sections: Array<keyof SearchResults> = ['courses', 'lectures', 'papers', 'tracks'];
  const totalHits = flatHits.length;
  const totalOptions = flatOptions.length;
  const showEmptySuggestions = !queryPending && enabled && !loading && !isError && totalOptions === 0;
  const hasRecoveryControls = showRetry || showEmptySuggestions;
  const showDropdown = open && (loading || (!queryPending && enabled));
  /* aria-activedescendant must resolve to a live option — only when the
     listbox is rendered and the active row exists. */
  const activeOptionId =
    showDropdown && flatOptions[activeIdx] ? `${listboxId}-opt-${activeIdx}` : undefined;

  /* SR announcement (15-g P1-1): the combined option count — actions
     and results share ONE listbox now, so the palette's counted-noun
     grammar («خيارات») applies here too (5-B5, A4 P2-4 consistency). */
  const announcement =
    queryPending || !enabled || loading
      ? ''
      : isError && !results
        ? 'تعذَّر إتمام البحث'
        : optionsCountAr(totalOptions);

  let runningIdx = 0;

  return (
    <div
      className="global-search"
      ref={containerRef}
      onBlur={(event) => {
        // In the recovery state Tab can move within the search controls.
        // Dismiss once it actually leaves; clicks outside also dismiss.
        if (hasRecoveryControls && event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <label
        className={`topbar-search${query ? ' has-clear' : ' has-shortcut'}`}
        onClick={() => setOpen(true)}
      >
        <span className="topbar-search-icon"><Icon icon={Search} size={16} /></span>
        <input
          ref={inputRef}
          type="text"
          placeholder={words.provider ? 'ابحث في المنصة (دورات، محاضرات، بحوث، مسارات)…' : 'ابحث في المنصة (مقررات، محاضرات، بحوث، مسارات)…'}
          aria-label="بحث"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={showDropdown}
          aria-controls={showDropdown ? listboxId : undefined}
          aria-activedescendant={activeOptionId}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className="topbar-search-clear"
            onClick={(e) => { e.preventDefault(); setQuery(''); inputRef.current?.focus(); }}
            aria-label="مسح"
          >
            <Icon icon={X} size={16} />
          </button>
        )}
        {!query && (
          <span className="topbar-search-shortcut">
            {/* bdi isolates the Latin/symbol run (⌘ first, then K) while
                letting the span keep the RTL context — a dir="ltr" on the
                span itself would flip its inset-inline-end anchor to the
                wrong physical side. */}
            <bdi>{isMac ? '⌘K' : 'Ctrl+K'}</bdi>
          </span>
        )}
      </label>

      {/* Results-count live region — mounted unconditionally so a
          settled announcement is never clipped by the dropdown's own
          mount/unmount (it would unmount before SRs read it). */}
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {showDropdown && (
        <div
          className="search-dropdown"
          role="listbox"
          id={listboxId}
          /* The pill's listbox carries the quick actions FIRST (5-B5),
             so the name names both halves — the palette's
             «الأوامر والنتائج» one-voice honesty. */
          aria-label="نتائج البحث والإجراءات"
        >
          {loading && (
            <div className="search-row search-loading" role="presentation">
              <span className="search-shimmer" />
              <span className="search-shimmer" />
              <span className="search-shimmer" />
            </div>
          )}

          {/* Fetch failure ≠ "no results" (15-d P2-8) — a retryable
              error row; stale cached hits (refetch failed on a term
              already in the cache) stay rendered below instead. */}
          {showRetry && (
            <div className="search-empty" role="presentation">
              <div className="search-empty-title">تعذَّر إتمام البحث</div>
              <div className="search-empty-tips" onKeyDown={onRecoveryKeyDown}>
                <button type="button" className="search-tip-pill" onClick={() => {
                  // Refetch replaces this button with loading feedback.
                  inputRef.current?.focus({ preventScroll: true });
                  void refetch();
                }}>
                  إعادة المحاولة
                </button>
              </div>
              <div className="search-empty-hint">تحقّق من اتصالك ثم أعد المحاولة.</div>
            </div>
          )}

          {/* 5-B5 (A4 P2-4): quick actions first — the palette's order. */}
          {navActions.length > 0 && (
            <div
              className="search-section"
              role="group"
              aria-labelledby={`${listboxId}-sec-actions`}
            >
              <div className="search-section-label" id={`${listboxId}-sec-actions`}>إجراءات سريعة</div>
              {navActions.map((item, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={`act-${item.to}`}
                    id={`${listboxId}-opt-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    tabIndex={showRetry ? -1 : undefined}
                    className={`search-row${isActive ? ' active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => goTo(item.to)}
                  >
                    <span className="search-row-icon">
                      <Icon icon={item.icon} size={16} />
                    </span>
                    <span className="search-row-body">
                      <span className="search-row-title" title={item.label}>{item.label}</span>
                    </span>
                    <Icon icon={ArrowLeft} size={16} className="search-row-arrow" />
                  </button>
                );
              })}
            </div>
          )}

          {showEmptySuggestions && (
            <div className="search-empty" role="presentation">
              {/* r280: the mk-ill kit's empty-search piece (the palette's
                  no-results moment — wiring guide §5 "Search-no-results
                  (GlobalSearch palette…)"). */}
              <div className="search-empty-illustration" aria-hidden>
                <MkIllustration name="empty-search" size={120} />
              </div>
              <div className="search-empty-title">لم نعثر على نتائج لـ«{debounced}»</div>
              <div className="search-empty-tips" onKeyDown={onRecoveryKeyDown}>
                جرّب: <button type="button" className="search-tip-pill" onClick={() => runSuggestedQuery('هندسة')}>هندسة</button>
                <button type="button" className="search-tip-pill" onClick={() => runSuggestedQuery('بحث')}>بحث</button>
                <button type="button" className="search-tip-pill" onClick={() => runSuggestedQuery('برمجة')}>برمجة</button>
                {!words.provider && <button type="button" className="search-tip-pill" onClick={() => runSuggestedQuery('كلية علوم الحاسوب')}>كلية علوم الحاسوب</button>}
              </div>
              <div className="search-empty-hint">
                {words.provider ? 'البحث يشمل الدورات والمحاضرات والبحوث المنشورة ومسارات التدريب.' : 'البحث يشمل المقرّرات والمحاضرات والبحوث المنشورة ومسارات التدريب.'}
              </div>
            </div>
          )}

          {results && totalHits > 0 && sections.map((section) => {
            const items = results[section];
            if (items.length === 0) return null;
            const sectionLabelId = `${listboxId}-sec-${section}`;
            return (
              <div
                key={section}
                className="search-section"
                role="group"
                aria-labelledby={sectionLabelId}
              >
                <div className="search-section-label" id={sectionLabelId}>{words.provider && section === 'courses' ? 'دورات' : SECTION_LABEL[section]}</div>
                {items.map((hit) => {
                  const idx = navActions.length + runningIdx++;
                  const isActive = idx === activeIdx;
                  /* wave 2-b (0-c P2-9): `${accent}1a` produced invalid CSS
                     whenever themeColor was null (`var(--accent)1a`). A
                     color-mix tint is valid for both hex and var() accents. */
                  const accent = gatedHitAccent(hit, resolvedTheme);
                  return (
                    <button
                      key={hit.id}
                      id={`${listboxId}-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`search-row${isActive ? ' active' : ''}`}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => goTo(hit.href)}
                    >
                      <span
                        className="search-row-icon"
                        style={{
                          background: `color-mix(in srgb, ${accent} 10%, transparent)`,
                          color: accent,
                        }}
                      >
                        <EmojiIcon emoji={hit.iconEmoji} size={16} fallback={Search} />
                      </span>
                      <span className="search-row-body">
                        <span className="search-row-title" title={hit.title}>{hit.title}</span>
                        <span className="search-row-sub">{hit.subtitle}</span>
                      </span>
                      <Icon icon={ArrowLeft} size={16} className="search-row-arrow" />
                    </button>
                  );
                })}
              </div>
            );
          })}

          {!loading && !isError && totalOptions > 0 && (
            <div className="search-footer" role="presentation">
              {/* kbd glyphs are a Latin/symbol run — dir="ltr" pins the
                  bidi order inside the RTL footer line (the reference grammar:
                  mixed-direction runs ride an explicit direction). */}
              <span className="kbd" dir="ltr">↑</span><span className="kbd" dir="ltr">↓</span> للتنقّل
              <span className="kbd" dir="ltr">↵</span> للفتح
              <span className="kbd" dir="ltr">Esc</span> للإغلاق
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────
   COMMAND PALETTE BODY (wave 21-a — audits 4-A2 P2-8 + P1-3)
   ───────────────────────────────────────────────────────────────
   The content of the ⌘K surface, mounted by AppShell inside the
   <CommandPalette> primitive (focus trap + scroll lock + Esc are the
   primitive's). Two federated sources in ONE listbox:

     1. Quick actions — the very nav items the sidebar renders
        (lib/nav.ts NAV_BY_ROLE, so the palette and the sidebar can
        never drift) plus a theme toggle. Filtered by the query,
        capped at a curated few while the box is empty.
     2. Live global-search results — the SAME ['search','global',term]
        query key GlobalSearch uses, so the two surfaces share one
        cache entry per term: opening the palette on a term the pill
        already fetched is served without a second GET. That is the
        "no duplicated state" contract — only the input text is local.

   Combobox ARIA mirrors GlobalSearch (the pattern A2 verified-good):
   role=combobox + aria-expanded/controls/activedescendant over one
   listbox of labelled groups, ↑/↓/Enter keyboard loop, and a polite
   counted-noun live region announcing the combined option count.
   Opens for every role; fully keyboard-operable; rows carry a 44px
   touch floor (layout.css, hover:none band).

   5-D3 (A10 P3-5): a «الأخيرة» recents section rides above the quick
   actions on the empty query — the last-run action ids persisted in
   the ui store (localStorage), resolved against the current role's
   list. Keyboard order starts at the recents; quick actions exclude
   them so no row renders twice. */
const PALETTE_ACTIONS_EMPTY_CAP = 7;

interface PaletteAction {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
}

export function CommandPaletteBody({ onClose, onDrawerNavigate, onDrawerAction }: {
  onClose: () => void;
  onDrawerNavigate?: (href: string) => void;
  onDrawerAction?: (action: () => void) => void;
}) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [kbStamp, setKbStamp] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const role = useAuthStore((s) => s.user?.role);
  const words = useTenantWords();
  const themeMode = useThemeStore((s) => s.mode);
  const setThemeMode = useThemeStore((s) => s.setMode);
  const resolvedTheme = resolveTheme(themeMode);
  // 5-D3 (A10 P3-5): the persisted last-run palette actions.
  const recentIds = useUiStore((s) => s.recentPaletteIds);
  const pushRecent = useUiStore((s) => s.pushRecentPalette);

  // Debounce — same cadence as the pill so the shared cache key only
  // sees settled terms.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Identical query to GlobalSearch — the shared queryClient cache is
  // the dedupe layer between the two surfaces.
  const institutionScope = useInstitutionScope();
  const queryPending = query.trim() !== debounced;
  const enabled = debounced.length >= 2;
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: withInstitutionScope(['search', 'global', debounced], institutionScope),
    enabled,
    queryFn: ({ signal }) =>
      unwrap<SearchResults>(
        api.get(`/search/global?q=${encodeURIComponent(debounced)}`, { signal }),
      ),
  });
  // Local quick actions stay visible during fetches; indexed results
  // are actionable only when the rendered palette shows them.
  const loading = queryPending || (enabled && (isFetching || isPending));
  const results = queryPending || loading ? null : data ?? null;
  const showRetry = !queryPending && enabled && !loading && isError && !results;

  const goTo = (href: string) => {
    if (onDrawerNavigate) {
      onDrawerNavigate(href);
      return;
    }
    onClose();
    /* r183-B7 (overlay history, A4 finding 2): the open palette owns a
       marker history entry (overlayStack pushes one per blocking
       layer). At select-time that entry is still CURRENT, so REPLACE
       it with the destination instead of pushing above it — the
       navigation itself consumes the marker, leaving browser Back a
       clean trip to the pre-palette page (no stranded same-URL entry
       = no dead back press). Same UX as the old push (Back from the
       destination still lands on the page the palette opened over). */
    navigate(href, { replace: true });
    /* 5-B5 (A4 §7): release focus from the input NOW. The palette
       unmounts asynchronously (exit window) — without this, the input
       keeps focus through the navigation commit and only releases it
       to <body> at the final unmount, AFTER the shell's pathname-keyed
       focus rescue already checked. Blurring here makes the orphan
       visible in time, so the shell lands focus on the new page's
       topbar title. */
    inputRef.current?.blur();
  };

  // Quick actions: the role's nav destinations + the theme toggle.
  // Every run records its id in the recents (5-D3) before firing.
  const allActions = useMemo<PaletteAction[]>(() => {
    const navItems = role
      ? navFor(role, words.provider).flatMap((g) => g.items).map((item) => ({
          id: `nav:${item.to}`,
          label: item.label,
          icon: item.icon,
          run: () => {
            pushRecent(`nav:${item.to}`);
            goTo(item.to);
          },
        }))
      : [];
    const theme: PaletteAction = {
      id: 'action:theme',
      label: resolvedTheme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن',
      icon: resolvedTheme === 'dark' ? Sun : Moon,
      run: () => {
        pushRecent('action:theme');
        setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
        onClose();
      },
    };
    /* r351 A2 (Q1f): the feedback sheet's palette seat — the floating
     * FAB is retired; this action + the topbar user menu are the two
     * doors. Opens after close so the modal owns the focus chain. */
    const feedback: PaletteAction = {
      id: 'action:feedback',
      label: 'أبلغ عن مشكلة أو اقترح',
      icon: MessageSquarePlus,
      run: () => {
        pushRecent('action:feedback');
        if (onDrawerAction) onDrawerAction(openFeedback);
        else {
          onClose();
          window.setTimeout(() => openFeedback(), 120);
        }
      },
    };
    return [...navItems, theme, feedback];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- goTo changes with the navigation callbacks above
  }, [role, resolvedTheme, setThemeMode, onClose, navigate, onDrawerNavigate, onDrawerAction, pushRecent, words.provider]);

  /* 5-D3 (A10 P3-5): the recents — persisted ids resolved against THIS
   * role's action list; a stale id (another role's route, a renamed
   * destination) never resolves and never renders. Only on the empty
   * query — with a term typed, the same items answer through the
   * filter, and matching against two lists would double-count. */
  const visibleRecents = useMemo(() => {
    if (queryPending || debounced) return [];
    const byId = new Map(allActions.map((a) => [a.id, a]));
    return recentIds
      .map((id) => byId.get(id))
      .filter((a): a is PaletteAction => a !== undefined);
  }, [debounced, recentIds, allActions, queryPending]);

  const actions = useMemo<PaletteAction[]>(() => {
    /* 5-B5 (A4 P2-6): raw includes() missed hamza/diacritic variants —
       «الاختبارات» never found «الاختبارات الإلكترونية» if the user's
       keyboard produced أ/إ variants. The shared normalizer (lib/search.ts)
       makes the palette's action filter answer exactly like the backend
       search route (and now the pill's — one matcher, three surfaces).
       5-C4 (A10 P2-4): multiword goes through the word-level matcher —
       word order no longer decides («الاختبارات بنك» → بنك الأسئلة
       والاختبارات), 4+-letter words tolerate one edit («الطالب» →
       «الطلاب»), and the colloquial «امتحان*» folds to the product
       vocabulary «اختبار*» (nav.ts D17-1). */
    /* r424-F3 (vs Linear · Raycast): the typed query now RANKS the
       actions instead of filtering in nav order — scored by the shared
       Arabic normalizer (prefix/token/substring/fuzzy affinity, the
       same folds the backend search speaks), then by recency, then nav
       order. The «الأخيرة» strip stays for the EMPTY query only; with a
       term typed, a recently-run match outranks a cold one at the same
       score inside this single ranked list. */
    if (queryPending) return [];
    if (debounced) return rankPaletteActions(allActions, debounced, recentIds);
    // Empty query: the curated cap, minus the recents already shown in
    // their own section — section sizes stay stable, no row twice.
    return allActions
      .filter((a) => !recentIds.includes(a.id))
      .slice(0, PALETTE_ACTIONS_EMPTY_CAP);
  }, [allActions, debounced, recentIds, queryPending]);

  const flatHits = useMemo(() => {
    if (!results) return [];
    return [
      ...results.courses,
      ...results.lectures,
      ...results.papers,
      ...results.tracks,
    ];
  }, [results]);

  // One flat keyboard order across all three sources — recents first.
  const flatOptions = useMemo(
    () => [...visibleRecents, ...actions, ...flatHits],
    [visibleRecents, actions, flatHits],
  );
  /* r299 (palette): reset on the list's IDENTITY, not its length — the
     length key left the highlight stuck mid-list when a new query
     returned the same option count (different items, stale activeIdx),
     and the length transition could also fire BETWEEN ArrowDown presses
     as async results landed (live-measured: identical ↓↓+Enter
     sequences activating different rows run-to-run). Any list change
     re-seeds the active row at 0 — the deterministic combobox
     contract. */
  useEffect(() => { setActiveIdx(0); }, [flatOptions]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!flatOptions.length || isImeKey(e.nativeEvent)) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % flatOptions.length);
      setKbStamp((s) => s + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + flatOptions.length) % flatOptions.length);
      setKbStamp((s) => s + 1);
    } else if (e.key === 'Enter') {
      const item = flatOptions[activeIdx];
      if (item) {
        e.preventDefault();
        if ('href' in item) goTo(item.href);
        else item.run();
      }
    }
  };

  /* aria-activedescendant must resolve to a live option. */
  const activeOptionId =
    flatOptions[activeIdx] != null ? `${listboxId}-opt-${activeIdx}` : undefined;

  /* r299: keyboard moves scroll the active row into view (the
     aria-activedescendant pattern keeps focus in the input, so without
     this the active row travels out of view in a scrolling list).
     Hover intentionally does not scroll — the mouse user is already
     looking at the row they entered. The ref mirror keeps the effect
     keyed on kbStamp only, so hover-driven activeIdx changes never
     trigger scrolling. */
  const activeIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeIdRef.current = activeOptionId ?? null;
  });
  useEffect(() => {
    if (!kbStamp) return;
    const id = activeIdRef.current;
    if (!id) return;
    document.getElementById(id)?.scrollIntoView({ block: 'nearest' });
  }, [kbStamp]);

  /* Polite count announcement — actions + results settle together. */
  const announcement = loading ? '' : optionsCountAr(flatOptions.length);

  const sections: Array<keyof SearchResults> = ['courses', 'lectures', 'papers', 'tracks'];
  const showEmpty =
    !loading && !isError && actions.length === 0 && visibleRecents.length === 0 && (!enabled || flatHits.length === 0);

  let runningIdx = 0;

  /* One row renderer for both action sections (5-D3): identical
   * markup, the recents and the quick list only differ by offset in
   * the flat keyboard order. */
  const actionRow = (action: PaletteAction, idx: number) => {
    const isActive = idx === activeIdx;
    return (
      <button
        key={action.id}
        id={`${listboxId}-opt-${idx}`}
        type="button"
        role="option"
        aria-selected={isActive}
        className={`search-row cmd-row${isActive ? ' active' : ''}`}
        onMouseEnter={() => setActiveIdx(idx)}
        onClick={() => action.run()}
      >
        <span className="search-row-icon cmd-row-icon">
          <Icon icon={action.icon} size={16} />
        </span>
        <span className="search-row-body">
          <span className="search-row-title" title={action.label}>{action.label}</span>
        </span>
        <Icon icon={CornerDownLeft} size={16} className="search-row-arrow" />
      </button>
    );
  };

  return (
    <div className="cmd-body">
      <div className="cmd-input-row">
        <span className="cmd-input-icon"><Icon icon={Search} size={16} /></span>
        <input
          ref={inputRef}
          type="text"
          className="cmd-input"
          placeholder="ابحث أو نفّذ أمراً…"
          aria-label="الأوامر والبحث"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded="true"
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck={false}
        />
        <span className="cmd-input-esc"><span className="kbd" dir="ltr">Esc</span></span>
      </div>

      <div className="cmd-list" role="listbox" id={listboxId} aria-label="الأوامر والنتائج">
        {loading && (
          <div className="search-row search-loading" role="presentation">
            <span className="search-shimmer" />
            <span className="search-shimmer" />
            <span className="search-shimmer" />
          </div>
        )}

        {showRetry && (
          <div className="search-empty" role="presentation">
            <div className="search-empty-title">تعذَّر إتمام البحث</div>
            <div className="search-empty-tips">
              <button type="button" className="search-tip-pill" onClick={() => {
                // Refetch replaces this button with loading feedback.
                inputRef.current?.focus({ preventScroll: true });
                void refetch();
              }}>
                إعادة المحاولة
              </button>
            </div>
            <div className="search-empty-hint">تحقّق من اتصالك ثم أعد المحاولة.</div>
          </div>
        )}

        {visibleRecents.length > 0 && (
          <div className="search-section" role="group" aria-labelledby={`${listboxId}-sec-recents`}>
            <div className="search-section-label" id={`${listboxId}-sec-recents`}>الأخيرة</div>
            {visibleRecents.map((action, idx) => actionRow(action, idx))}
          </div>
        )}

        {actions.length > 0 && (
          <div className="search-section" role="group" aria-labelledby={`${listboxId}-sec-actions`}>
            <div className="search-section-label" id={`${listboxId}-sec-actions`}>إجراءات سريعة</div>
            {actions.map((action, idx) => actionRow(action, visibleRecents.length + idx))}
          </div>
        )}

        {results && sections.map((section) => {
          const items = results[section];
          if (items.length === 0) return null;
          const sectionLabelId = `${listboxId}-sec-${section}`;
          return (
            <div key={section} className="search-section" role="group" aria-labelledby={sectionLabelId}>
              <div className="search-section-label" id={sectionLabelId}>{words.provider && section === 'courses' ? 'دورات' : SECTION_LABEL[section]}</div>
              {items.map((hit) => {
                const idx = visibleRecents.length + actions.length + runningIdx++;
                const isActive = idx === activeIdx;
                /* r415: the shared gate — the palette body shares the
                 * hits and the risk (see gatedHitAccent above). */
                const accent = gatedHitAccent(hit, resolvedTheme);
                return (
                  <button
                    key={hit.id}
                    id={`${listboxId}-opt-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`search-row cmd-row${isActive ? ' active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => goTo(hit.href)}
                  >
                    <span
                      className="search-row-icon cmd-row-icon"
                      style={{
                        background: `color-mix(in srgb, ${accent} 10%, transparent)`,
                        color: accent,
                      }}
                    >
                      <EmojiIcon emoji={hit.iconEmoji} size={16} fallback={Search} />
                    </span>
                    <span className="search-row-body">
                      <span className="search-row-title" title={hit.title}>{hit.title}</span>
                      <span className="search-row-sub">{hit.subtitle}</span>
                    </span>
                    <Icon icon={ArrowLeft} size={16} className="search-row-arrow" />
                  </button>
                );
              })}
            </div>
          );
        })}

        {showEmpty && (
          <div className="search-empty" role="presentation">
            <div className="search-empty-title">
              {debounced ? `لم نعثر على أوامر تطابق «${debounced}»` : 'لا توجد أوامر متاحة'}
            </div>
            <div className="search-empty-hint">
              {words.provider ? 'جرّب كلمة من اسم الدورة أو وجهة من القائمة الجانبية.' : 'جرّب كلمة من اسم المقرّر أو وجهة من القائمة الجانبية.'}
            </div>
          </div>
        )}
      </div>

      <div className="cmd-foot" role="presentation">
        <span className="kbd" dir="ltr">↑</span><span className="kbd" dir="ltr">↓</span> للتنقّل
        <span className="kbd" dir="ltr">↵</span> للتنفيذ
        <span className="kbd" dir="ltr">Esc</span> للإغلاق
      </div>

      {/* Combined-count live region — mounted unconditionally so a
          settled announcement is never clipped by the palette unmount. */}
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
