/**
 * AndrewLanding — the r398 public surface, built to the reference's grammar.
 *
 * Measured against https://www.andrew.cards/ (docs/r398/ANDREW-MATCH.md):
 * one continuous beige ground, a fixed wordmark + pills + MENU, a centred
 * editorial hero (script word over a serif headline, 26px lede, two 3px
 * pills), a hairline progress bar, a scrolling marquee line, split rows,
 * the pinned 01..07 scene, and — wave 3 — the dark tiers selector, the
 * tabbed FAQ and the dark footer, all inside the same shell.
 *
 * The funnel contract (tests/unit/landing-funnel.test.tsx) is pinned on
 * this surface: the header carries «ابدأ» → /auth/register and
 * «تسجيل الدخول» → /auth, the hero repeats the pair, and the bands own
 * their single affordances — five register doors and five login doors
 * in total. The MENU sheet is sections-only navigation; it never carries
 * auth routes (that would break the 5+5 counts).
 *
 * Over dark regions the fixed chrome flips: the scroll walk reads every
 * `[data-andrew-dark]` rect and flips the header (`data-on-dark`) and
 * the dock (`data-ondark`) when a dark band crosses their zone — the
 * reference's transparent header does exactly this over its night
 * banners.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { acquireScrollLock, releaseScrollLock } from '../../../lib/scrollLock';
import '../../../styles/andrew/andrew.css';
import MarqueeBand from './MarqueeBand';
import RivetedLabel from './Riveted';
import SplitBand from './SplitBand';
import StepsBand from './StepsBand';
import { initAndrewReveal } from './reveal';

/* wave 3 rides lazy boundaries — the plan's bundle rule: every band
   after the eager spine (hero + marquee + split + steps) is a chunk */
const TiersBand = lazy(() => import('./TiersBand'));
const FaqBand = lazy(() => import('./FaqBand'));
const Footer = lazy(() => import('./Footer'));
/* the 3D card rides its own chunk — three.js never lands in the entry */
const CardScene = lazy(() => import('./CardScene'));

const SECTIONS = [
  { id: 'top', label: 'البداية' },
  { id: 'life', label: 'الحياة الجامعية' },
  { id: 'steps', label: 'الخطوات' },
  { id: 'tiers', label: 'الباقات' },
  { id: 'faq', label: 'الأسئلة' },
] as const;

export default function AndrewLanding() {
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const dockRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const firstMenuLinkRef = useRef<HTMLAnchorElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState<string>('top');
  const [menuOpen, setMenuOpen] = useState(false);
  /* the Switch Card state: the hero's day/night face — the reference's
     light/dark toggle. data-andrew-dark on the hero flips the fixed
     chrome through the same scroll walk that serves the bands. */
  const [night, setNight] = useState(false);
  /* the silky scroll (plan §6: Lenis + GSAP): the reference's grammar is
     a smoothed window scroll — reduced motion keeps the native one. The
     instance sits in a ref so the MENU's scroll lock and the anchor
     interception can reach it without re-wiring effects. */
  const lenisRef = useRef<import('lenis').default | null>(null);

  /* the loader holds one beat, then the ground is the page */
  useEffect(() => {
    const t = window.setTimeout(() => setLoaded(true), 620);
    return () => window.clearTimeout(t);
  }, []);

  /* one scroll owner: progress + the dock's active section + the chrome
     flip over dark regions — one rAF per scroll, three reads, no state
     churn except the active section string */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      root.style.setProperty('--p', String(p));
      root.style.setProperty('--lp', '1');
      root.dataset.scrolled = window.scrollY > window.innerHeight * 0.6 ? 'true' : 'false';
      let active: string = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.45) active = s.id;
      }
      setCurrent(active);
      /* the chrome flip: a dark band crossing the header's top strip or
         the dock's mid band turns their ink to paper (grammar §2 (5)) */
      const darks = root.querySelectorAll<HTMLElement>('[data-andrew-dark="true"]');
      let headDark = false;
      let dockDark = false;
      const headY = 44;
      const dockY = window.innerHeight * 0.5;
      for (const el of darks) {
        const r = el.getBoundingClientRect();
        if (r.top <= headY && r.bottom >= headY) headDark = true;
        if (r.top <= dockY && r.bottom >= dockY) dockDark = true;
      }
      if (headerRef.current) headerRef.current.dataset.onDark = headDark ? 'true' : 'false';
      if (dockRef.current) dockRef.current.dataset.ondark = dockDark ? 'true' : 'false';
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  /* the reveal: one engine (reveal.ts), scoped to this page's root —
     the bands keep their own scoped init for their subtree */
  useEffect(() => initAndrewReveal(rootRef.current), []);

  /* the silk under the scroll: Lenis drives the window, GSAP's ticker
     drives Lenis (the documented pairing), and anchor doors ride the
     same smoothing so the dock and the MENU land on the same easing */
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let disposed = false;
    let teardown: (() => void) | undefined;

    (async () => {
      try {
        const Lenis = (await import('lenis')).default;
        const { gsap } = await import('gsap');
        const { ScrollTrigger } = await import('gsap/ScrollTrigger');
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
        const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
        lenisRef.current = lenis;
        lenis.on('scroll', ScrollTrigger.update);
        const raf = (time: number) => lenis.raf(time * 1000);
        gsap.ticker.add(raf);
        gsap.ticker.lagSmoothing(0);
        teardown = () => {
          gsap.ticker.remove(raf);
          lenis.destroy();
          lenisRef.current = null;
        };
      } catch {
        /* the native scroll is the honest fallback */
      }
    })();

    return () => {
      disposed = true;
      teardown?.();
    };
  }, []);

  /* anchor doors: the dock, the MENU and the hero's more-link all glide
     on Lenis instead of the browser's instant jump */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href')!.slice(1);
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      const lenis = lenisRef.current;
      if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.2 });
      else el.scrollIntoView({ behavior: 'smooth' });
      history.replaceState(null, '', `#${id}`);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, []);

  /* the MENU owns the scroll while open; Escape hands it back, and the
     opener regains focus — the keyboard user is never stranded inside a
     closed menu (the r170d/r188 contract, carried to the sheet) */
  useEffect(() => {
    if (!menuOpen) return undefined;
    acquireScrollLock('andrew-menu');
    lenisRef.current?.stop();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    firstMenuLinkRef.current?.focus();
    return () => {
      releaseScrollLock('andrew-menu');
      lenisRef.current?.start();
      document.removeEventListener('keydown', onKey);
      if (menuBtnRef.current?.isConnected) menuBtnRef.current.focus();
    };
  }, [menuOpen]);

  return (
    <div className="andrew-root" ref={rootRef} data-scrolled="false" data-night={night ? 'true' : 'false'}>
      {/* decorative boot moment: hidden from the a11y tree unconditionally —
          the axe `region` rule fires on its un-landmarked text otherwise */}
      <div className="andrew-loader" data-done={loaded ? 'true' : 'false'} aria-hidden="true">
        <span className="andrew-loader-mark">أُلارا</span>
        <span className="andrew-loader-rail">
          <i />
        </span>
      </div>

      <a href="#main" className="andrew-skip">
        تخطَّ إلى المحتوى
      </a>

      <header className="andrew-header" ref={headerRef} data-on-dark="false">
        <span className="andrew-progress" aria-hidden="true">
          <i />
        </span>
        <Link to={ROUTES.root} className="andrew-wordmark">
          أُلارا<i>.</i>
        </Link>
        <nav aria-label="أقسام الصفحة" className="andrew-header-nav">
          <Link to={ROUTES.auth} className="andrew-pill andrew-pill--ghost andrew-header-login">
            <RivetedLabel label="تسجيل الدخول" />
          </Link>
          <Link to={ROUTES.authRegister} className="andrew-pill">
            <RivetedLabel label="ابدأ" />
          </Link>
          <button
            ref={menuBtnRef}
            type="button"
            className="andrew-menu-btn"
            aria-expanded={menuOpen ? 'true' : 'false'}
            aria-controls="andrew-menu"
            onClick={() => setMenuOpen(true)}
          >
            القائمة
          </button>
        </nav>
      </header>

      <nav
        className="andrew-dock"
        ref={dockRef}
        data-visible={current !== 'top' ? 'true' : 'false'}
        aria-label="التنقّل بين الأقسام"
      >
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} aria-current={current === s.id ? 'true' : 'false'}>
            <span className="andrew-dock-label">{s.label}</span>
          </a>
        ))}
      </nav>

      {/* the MENU drawer: sections only — the auth doors stay in the header
          so the 5+5 funnel counts never move (the keyboard contract pins
          five section doors + zero auth doors + Escape + focus return) */}
      {menuOpen && (
        <div
          className="andrew-menu"
          id="andrew-menu"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة الأقسام"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false);
          }}
        >
          <div className="andrew-menu-panel">
            <button
              type="button"
              className="andrew-menu-btn andrew-menu-close"
              aria-label="إغلاق القائمة"
              onClick={() => setMenuOpen(false)}
            >
              إغلاق
            </button>
            <nav className="andrew-menu-nav" aria-label="الأقسام">
              {SECTIONS.map((s, i) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  ref={i === 0 ? firstMenuLinkRef : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="andrew-menu-num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {s.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className="andrew-page">
        <section
          className="andrew-band andrew-hero"
          id="top"
          aria-labelledby="hero-title"
          data-andrew-dark={night ? 'true' : undefined}
        >
          {/* the photographic stage (plan §4.1): fresh dune scenes, never the
              reference's own files — the scrim keeps the type AA over both */}
          <div className="andrew-hero-stage" aria-hidden="true">
            <img
              className="andrew-hero-bg"
              data-face="day"
              src="/experience/media/hero-dunes-light.webp"
              alt=""
            />
            <img
              className="andrew-hero-bg"
              data-face="night"
              src="/experience/media/hero-dunes-dark.webp"
              alt=""
            />
            <span className="andrew-hero-rays" />
          </div>
          <p className="andrew-eyebrow andrew-reveal">المنصّة الجامعية الذكية</p>
          <div className="andrew-hero-title">
            <span className="andrew-script andrew-reveal" data-delay="1">
              تعرّف على
            </span>
            <h1 className="andrew-display andrew-reveal" id="hero-title" data-delay="2">
              مسار أُلارا
            </h1>
          </div>
          <p className="andrew-lede andrew-hero-lede andrew-reveal" data-delay="2">
            صُمّمت لمن يستثمر في تعليمه بجدّية ويتوقّع من ذلك عائدًا يستحق: مسار واحد يربط المحاضرات،
            البحث، والتخرّج.
          </p>
          <div className="andrew-hero-actions andrew-reveal" data-delay="3">
            <Link to={ROUTES.authRegister} className="andrew-pill">
              <RivetedLabel label="ابدأ الآن" />
            </Link>
            <Link to={ROUTES.auth} className="andrew-pill andrew-pill--ghost">
              <RivetedLabel label="تسجيل الدخول" />
            </Link>
            <button
              type="button"
              className="andrew-pill andrew-pill--ghost andrew-hero-switch"
              aria-pressed={night}
              onClick={() => setNight((n) => !n)}
            >
              <RivetedLabel label={night ? 'أصبح نهاريًا ⇄' : 'بدّل البطاقة ⇄'} />
            </button>
          </div>

          {/* the metal card: code-built (CardScene) over a CSS flat plate
              that doubles as the WebGL-less and reduced-motion answer */}
          <div className="andrew-hero-card andrew-reveal" data-delay="3" data-night={night ? 'true' : 'false'}>
            <div className="andrew-card-flat" aria-hidden="true">
              <b>أُلارا</b>
              <span>بطاقة مسار الإتقان</span>
            </div>
            <Suspense fallback={null}>
              <CardScene night={night} />
            </Suspense>
          </div>
          <a href="#life" className="andrew-hero-more andrew-reveal" data-delay="3">
            اكتشف المسار
          </a>
          <span className="andrew-hero-rule andrew-reveal" data-delay="3" aria-hidden="true" />
        </section>

        <MarqueeBand />
        <SplitBand />
        <StepsBand />
        <Suspense fallback={null}>
          <TiersBand />
          <FaqBand />
        </Suspense>
      </main>

      <Suspense fallback={null}>
        <Footer />
      </Suspense>
    </div>
  );
}
