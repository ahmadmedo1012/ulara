/**
 * PublicShell — the r369 chrome for the inner public pages (slice B).
 *
 * One shell for every public route that is not the landing: the same
 * warm nav (route-aware instead of the landing's in-page anchors), the
 * same footer, the same skip link, the same theme control. The landing
 * keeps its own stage navigator; these pages get the public register.
 */
import { useEffect, useRef } from 'react';
import { tripoliDayKey } from '../../../../lib/calendar';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Glyph } from '../../../icons';
import { Logo } from '../../../../brand';
import { ROUTES } from '../../../../lib/routes';
import { ThemeToggle, useThemeSync } from '../../../layout/ThemeToggle';
import { Footer } from '..';
import { ScrollSpine } from '../../../layout/ScrollSpine';
import { initWorldReveal } from '../../world/reveal';
/* the shell speaks the landing's grammar (w369-nav, w369-btn,
   w369-em, w369-h2, w369-footer…), so the landing sheet must load on
   every inner page — the kit sheet then adds the T1–T5 blocks.
   world/2 (P3): world-pages.css loads LAST and re-skins the whole
   vocabulary to the WORLD CONTRACT (palette, tactile buttons, radii,
   focus ring) without touching DOM or class names. */
import '../../../../styles/landing/r369.css';
import '../../../../styles/landing/r369-pages.css';
import '../../../../styles/landing/world-pages.css';
/* r424-a · A5 — public chrome: topbar lift on scroll, .lg document
   scrollbar restored under Lenis. Scoped selectors inside. */
import '../../../../styles/public/public-chrome-r424.css';
import { useMobileMenu } from '../useMobileMenu';


const PAGE_LINKS = [
  { to: ROUTES.capabilities, label: 'القدرات' },
  { to: ROUTES.colleges, label: 'الكليات' },
  { to: '/campus', label: 'بيئة العمل الرقمية' },
  { to: '/competitions', label: 'المسابقات' },
  { to: '/app', label: 'التطبيق' },
  { to: '/help', label: 'المساعدة' },
] as const;

const MOBILE_ACTIONS = '(max-width: 900px)';
const HEADER_ACTIONS = '.w369-nav-actions';
const MENU_ACTIONS = '#p369-mobile-menu[data-state="open"] .w369-mobile-cta';

// CSS swaps the action links at 900px. Recover only focus lost because the
// current action disappeared, not a Tab, click or explicit focus elsewhere.
function restoreResizedAction(header: HTMLElement, source: EventTarget, burger: HTMLButtonElement | null) {
  if (!(source instanceof HTMLAnchorElement) || source.getClientRects().length) return;
  const route = source.getAttribute('href');
  if (route !== ROUTES.auth && route !== ROUTES.authRegister) return;
  const mobile = window.matchMedia(MOBILE_ACTIONS);
  const narrowed = mobile.matches;
  if (!source.closest(narrowed ? HEADER_ACTIONS : MENU_ACTIONS)) return;

  // Let the existing blur handler finish closing the menu before choosing
  // an exposed destination. Do not override newer focus or a second resize.
  const pending = new AbortController();
  const invalidate = () => pending.abort();
  const options = { capture: true, signal: pending.signal };
  document.addEventListener('focusin', invalidate, options);
  document.addEventListener('pointerdown', invalidate, options);
  document.addEventListener('keydown', invalidate, options);
  window.requestAnimationFrame(() => {
    const stale = pending.signal.aborted;
    pending.abort();
    if (stale || !header.isConnected || document.activeElement !== document.body || mobile.matches !== narrowed) return;
    const selector = narrowed ? MENU_ACTIONS : HEADER_ACTIONS;
    const equivalent = [...header.querySelectorAll<HTMLAnchorElement>(`${selector} a`)]
      .find((link) => link.getAttribute('href') === route && link.getClientRects().length && !link.closest('[inert]'));
    const target = equivalent ?? (narrowed ? burger : null);
    if (target?.getClientRects().length) target.focus({ preventScroll: true });
  });
}

function PublicNav() {
  const { open, mounted, toggle, burgerRef, state } = useMobileMenu();
  return (
    <header
      className="w369-nav p369-nav"
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) {
          // Do not cover the newly focused content with the exit animation.
          toggle(false, true);
        }
        if (!event.relatedTarget) restoreResizedAction(event.currentTarget, event.target, burgerRef.current);
      }}
    >
      <div className="w369-nav-inner">
        <Link to={ROUTES.root} className="w369-brand" aria-label="أُلارا — الصفحة الرئيسية">
          <span className="w369-brand-mark" aria-hidden="true"><Logo variant="mark" size={36} /></span>
          <span className="w369-brand-word">أُلارا</span>
        </Link>

        <nav className="w369-nav-links p369-nav-links" aria-label="صفحات المنصّة">
          {PAGE_LINKS.slice(0, 4).map((l) => (
            <NavLink key={l.to} to={l.to} className="p369-nav-link">{l.label}</NavLink>
          ))}
        </nav>

        <div className="w369-nav-actions">
          <ThemeToggle />
          <Link to={ROUTES.auth} className="w369-btn w369-btn-ghost w369-nav-login">تسجيل الدخول</Link>
          <Link to={ROUTES.authRegister} className="w369-btn w369-btn-primary">
            أنشئ حسابك
            <Glyph name="arrowLeft" size={16} />
          </Link>
        </div>

        <button
          ref={burgerRef}
          type="button"
          className="w369-nav-burger"
          aria-expanded={open}
          aria-controls="p369-mobile-menu"
          aria-label={open ? 'إغلاق القائمة' : 'فتح القائمة'}
          onClick={() => toggle(!open)}
        >
          <Glyph name={open ? 'close' : 'menu'} size={22} />
        </button>
      </div>

      {mounted && (
        <div
          className="w369-mobile-menu"
          id="p369-mobile-menu"
          data-state={state}
          aria-hidden={!open || undefined}
          {...(open ? {} : { inert: '' })}
        >
          <NavLink to={ROUTES.root} end className="w369-mobile-link">الصفحة الرئيسية</NavLink>
          {PAGE_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className="w369-mobile-link" onClick={() => toggle(false)}>{l.label}</NavLink>
          ))}
          <NavLink to="/about" className="w369-mobile-link" onClick={() => toggle(false)}>عن أُلارا</NavLink>
          <NavLink to="/contact" className="w369-mobile-link" onClick={() => toggle(false)}>التواصل</NavLink>
          <div
            className="w369-mobile-theme"
            onClick={(e) => e.stopPropagation()}
            role="presentation"
          >
            <span className="w369-mobile-theme-label">المظهر</span>
            <ThemeToggle />
          </div>
          <div className="w369-mobile-cta">
            <Link to={ROUTES.authRegister} className="w369-btn w369-btn-primary" onClick={() => toggle(false)}>
              أنشئ حسابك
            </Link>
            <Link to={ROUTES.auth} className="w369-btn w369-btn-ghost" onClick={() => toggle(false)}>
              تسجيل الدخول
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicShell({ children, presentation }: { children: React.ReactNode; presentation?: 'terminal-showcase' | 'terminal-ledger' | 'terminal-register' }) {
  useThemeSync();
  const mainRef = useRef<HTMLElement>(null);
  /* the warm ground is the page's own; make sure no retired landing
     grammar (grain film) leaks onto the inner pages. */
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.classList.remove('ula-grain');
    document.body.classList.add('w369-active');
    return () => document.body.classList.remove('w369-active');
  }, []);
  /* LIFE ROUND: the lane-2 reveal engine on every inner public page —
     [data-w2-reveal] nodes rise once when seen (late-mounted async
     content admitted by the engine's MutationObserver). */
  useEffect(() => initWorldReveal(mainRef.current), []);
  /* r422-a5 — the public route enter, replayed for real. Measured at
     390 (2026-12): WorldRouteTransitions' VT branch never calls
     document.startViewTransition (0 calls across an SPA navigation;
     a post-commit effect cannot snapshot the old DOM anyway), so on
     VT-capable engines public routes hard-cut with neither VT nor
     the class fallback. The app shell keeps its own single mechanism
     (PageTransition strips) — this replay is scoped to the public
     shell's <main> and reuses the world contract's w-route-enter
     keyframes (opacity/transform only; the theme.css RM belt
     collapses it to none). */
  const { pathname } = useLocation();
  useEffect(() => {
    // On a route entry the browser may try the fragment before this lazy
    // public page mounts. Same-page links still use native fragment handling.
    const hash = window.location.hash;
    if (!hash) return undefined;
    let id: string;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return undefined;
    }
    const main = mainRef.current;
    const target = document.getElementById(id);
    if (!target || !main?.contains(target)) return undefined;
    const frame = requestAnimationFrame(() => {
      if (target.isConnected && window.location.pathname === pathname && window.location.hash === hash) {
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
  useEffect(() => {
    const el = mainRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    el.classList.remove('w-route-enter');
    void el.offsetWidth; // reflow to restart the animation
    el.classList.add('w-route-enter');
    const timer = window.setTimeout(() => el.classList.remove('w-route-enter'), 700);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  const year = Number(tripoliDayKey(new Date()).slice(0, 4));
  return (
    <div className="w369 p369" data-public-presentation={presentation}>
      <a href="#main" className="skip-link w369-skip">تخطَّ إلى المحتوى</a>
      <PublicNav />
      {/* r378 WP1 (D04): the shared scroll spine — the landing's
          reading-progress grammar (rail + numbered section index) on
          every public page with three or more named sections. The
          window is the scroller here; the chip fades over the footer. */}
      <ScrollSpine variant="public" mode="sections" />
      <main id="main" tabIndex={-1} className="p369-main" ref={mainRef}>
        {children}
      </main>
      <Footer year={year} />
    </div>
  );
}
