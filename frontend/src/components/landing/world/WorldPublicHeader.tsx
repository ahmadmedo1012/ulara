/**
 * WorldPublicHeader — the one public header for the world surfaces.
 *
 * Grammar: wordmark (start side), section links (desktop), ghost login
 * + primary «ابدأ» (register) — the funnel contract's header doors —
 * and a «القائمة» sheet button on phones. The sheet is sections-only
 * (zero auth routes — the 5+5 funnel counts never move). A 2 px amber
 * progress hairline tracks the scroll. The bar is transparent over the
 * hero and gains surface + shadow once scrolled.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { acquireScrollLock, releaseScrollLock } from '../../../lib/scrollLock';
import { useFocusTrap } from '../../overlays/useFocusTrap';
import '../../../styles/landing/landing-chrome.css';

const PUBLIC_SECTIONS = [
  { id: 'product', label: 'المنصّة' },
  { id: 'pillars', label: 'لماذا أُلارا' },
  { id: 'journey', label: 'كيف تبدأ' },
  { id: 'institutions', label: 'المؤسسات' },
  { id: 'faq', label: 'الأسئلة' },
] as const;

export default function WorldPublicHeader({ progress = true }: { progress?: boolean }) {
  const barRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const firstMenuLinkRef = useRef<HTMLAnchorElement>(null);
  const pendingSectionRef = useRef<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  /* r410 (WCAG 2.4.3): the sheet declares aria-modal="true" but nothing
     contained Tab — keyboard users tabbed behind the 32%-ink scrim to
     content they could not see. Every authed modal in the app mounts this
     same primitive; the public menu now speaks it too. */
  useFocusTrap({
    open: menuOpen,
    containerRef: menuRef,
    closeOnEscape: true,
    onClose: () => setMenuOpen(false),
    overlayKind: 'w2-menu',
  });

  /* one rAF-gated scroll read: progress hairline + scrolled state
     + scroll-spy (r405 W1: «where am I» — the section whose band
     crosses the 38% line of the viewport is the current one).
     r440: the scroll read touches NO layout API — section bands,
     document max and viewport height are measured once and re-measured
     on resize / content-height change (ResizeObserver on body), so the
     per-frame scroll handler is pure arithmetic + guarded writes. The
     previous version read scrollHeight + five section rects every frame,
     and those reads landed after GSAP's same-frame style writes — a
     forced synchronous reflow every frame (measured: the top JS cost of
     the landing scroll under 4× CPU throttle). */
  useEffect(() => {
    let raf = 0;
    const metrics = {
      vh: typeof window === 'undefined' ? 0 : window.innerHeight,
      max: 0,
      sections: [] as { id: string; top: number; bottom: number }[],
    };
    const measure = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      metrics.vh = vh;
      metrics.max = Math.max(0, document.documentElement.scrollHeight - vh);
      const sections: { id: string; top: number; bottom: number }[] = [];
      for (const s of PUBLIC_SECTIONS) {
        const el = document.getElementById(s.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        sections.push({ id: s.id, top: r.top + y, bottom: r.bottom + y });
      }
      metrics.sections = sections;
    };
    let lastY = window.scrollY;
    const read = () => {
      raf = 0;
      const vh = metrics.vh || window.innerHeight;
      const y = lastY;
      const max = metrics.max;
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      /* scroll-spy against the cached document bands (no layout read) */
      const line = y + vh * 0.38;
      let current: string | null = null;
      for (const s of metrics.sections) {
        if (s.top <= line && s.bottom > line) {
          current = s.id;
          break;
        }
      }
      /* guarded writes: an unchanged dataset value is not re-written
         (assigning a dataset property always sets the attribute). */
      const scrolled = y > 24 ? 'true' : 'false';
      const pastHero = y > vh * 0.7 ? 'true' : 'false';
      const bar = barRef.current;
      if (bar) {
        if (bar.dataset.scrolled !== scrolled) bar.dataset.scrolled = scrolled;
      }
      /* the hairline advances via a direct transform on its own <i> (one leaf
         element, compositor-friendly). Writing --w2-progress on the header
         bar instead invalidated the whole header subtree every frame — a hot
         line in the scroll CPU profile (r440). */
      if (progressEl) {
        const next = `scaleX(${Math.round(p * 1000) / 1000})`;
        if (progressEl.style.transform !== next) progressEl.style.transform = next;
      }
      /* the sticky phone CTA rides the same read: it appears once the
         hero has been passed and hides again at the top */
      const root = bar?.closest('.w2-root') ?? bar;
      if (root && (root as HTMLElement).dataset.pastHero !== pastHero) {
        (root as HTMLElement).dataset.pastHero = pastHero;
      }
      /* only commit to React when the active section actually changes: the
         old functional updater was invoked every scroll frame (even when it
         returned the same value), scheduling a React render per frame during
         the landing scroll — the measured scroll long-task driver. */
      if ((current !== null || y > vh * 0.5) && current !== activeRef.current) {
        activeRef.current = current;
        setActiveSection(current);
      }
    };
    const progressEl = barRef.current?.querySelector<HTMLElement>('.w2-progress i') ?? null;
    const onScroll = () => { lastY = window.scrollY; if (!raf) raf = window.requestAnimationFrame(read); };
    const onResize = () => { measure(); lastY = window.scrollY; onScroll(); };
    measure();
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('load', onResize);
    /* content height changes (pin spacers, late sections, font swap) move
       the bands and the document max — re-measure then, not per frame */
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      ro = new ResizeObserver(onResize);
      ro.observe(document.body);
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('load', onResize);
      ro?.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  /* the sheet owns the scroll lock; Escape closes; focus returns */
  useEffect(() => {
    if (!menuOpen) return undefined;
    acquireScrollLock('w2-menu');
    /* capture the burger node up front: the header is persistent chrome,
       so the node is stable — this satisfies the ref-in-cleanup contract */
    const menuBtn = menuBtnRef.current;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    firstMenuLinkRef.current?.focus();
    return () => {
      /* release the lock FIRST: the pre-menu offset is restored here, so
         the section jump below must run after it to stick */
      releaseScrollLock('w2-menu');
      document.removeEventListener('keydown', onKey);
      const target = pendingSectionRef.current;
      pendingSectionRef.current = null;
      const el = target ? document.getElementById(target) : null;
      if (target && el) {
        const smooth = window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches;
        el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
        history.replaceState(null, '', `#${target}`);
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
        el.focus({ preventScroll: true });
        return;
      }
      if (menuBtn?.isConnected) menuBtn.focus();
    };
  }, [menuOpen]);

  return (
    <>
      <header
        className="w2-header"
        ref={barRef}
        data-scrolled="false"
        data-menu-open={menuOpen ? 'true' : 'false'}
      >
        {progress && (
          <span className="w2-progress" aria-hidden="true">
            <i />
          </span>
        )}
        <Link to={ROUTES.root} className="w2-wordmark" aria-label="أُلارا. الصفحة الرئيسية">
          أُلارا<i>.</i>
        </Link>
        <nav className="w2-header-nav" aria-label="أقسام الصفحة">
          {PUBLIC_SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="w2-header-link"
              aria-current={activeSection === s.id ? 'true' : undefined}
            >
              {s.label}
            </a>
          ))}
          <Link to={ROUTES.auth} className="w2-btn w2-btn--quiet w2-header-login">
            تسجيل الدخول
          </Link>
          <Link to={ROUTES.authRegister} className="w2-btn w2-btn--primary w2-header-cta">
            ابدأ
          </Link>
          {/* ONE menu control: it opens AND closes (the r309 scroll-lock
              contract's trigger semantics), and the header rides above the
              sheet while open so the control never traps the user. */}
          <button
            ref={menuBtnRef}
            type="button"
            className="w2-menu-btn"
            aria-expanded={menuOpen ? 'true' : 'false'}
            aria-controls="w2-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'إغلاق' : 'القائمة'}
          </button>
        </nav>
      </header>

      {menuOpen && (
        <div
          className="w2-menu"
          id="w2-menu"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة الأقسام"
          ref={menuRef}
          onClick={(e) => { if (e.target === e.currentTarget) setMenuOpen(false); }}
        >
          <div className="w2-menu-panel">
            <button
              type="button"
              className="w2-menu-close"
              aria-label="إغلاق القائمة"
              onClick={() => setMenuOpen(false)}
            >
              إغلاق
            </button>
            <nav className="w2-menu-nav" aria-label="الأقسام">
              {PUBLIC_SECTIONS.map((s, i) => (
                <a
                  key={s.id}
                  data-w2-menu-link
                  href={`#${s.id}`}
                  ref={i === 0 ? firstMenuLinkRef : undefined}
                  aria-current={activeSection === s.id ? 'true' : undefined}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    /* the jump must run AFTER the body scroll lock releases
                       (the r309 fragment contract) — the cleanup reads this
                       ref. It was never assigned: the menu links closed the
                       sheet and lost the scroll. */
                    pendingSectionRef.current = s.id;
                    setMenuOpen(false);
                  }}
                >
                  <span className="w2-menu-num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {s.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
