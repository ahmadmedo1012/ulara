/**
 * LandingPage — «منصّة جامعية هادئة» (r374, refined from r369).
 *
 * The public surface is ONE numbered argument, composed here from the
 * components/landing/r369 band set:
 *
 *   nav → hero 01 → marquee → 02 المنهج → 03 التقدّم → 04 التوثيق →
 *   05 الانتظام → 06 مسار الإتقان → roles → faq → cta → footer
 *
 * What the page still owns (unchanged contracts):
 * · the guest gate — authenticated visitors are redirected to their
 *   role's dashboard, never shown the landing;
 * · the entrance gate — a short brand beat plays on every FULL page load
 *   (R313 D10 owner decision — the replay rule is deliberate; the
 *   document-lifetime flag in lib/motion/introGate only suppresses it
 *   across client-side route navigations within one document), is skipped
 *   under reduced motion / save-data, and the e2e fixtures skip it with
 *   sessionStorage['ulara-intro-skip'] = '1';
 * · the theme sync (light/dark/system) and the Arabic RTL shell;
 * · the funnel — 5 register CTAs + 5 login affordances, pinned by
 *   tests/unit/landing-funnel.test.tsx;
 * · the skip link as the first tab stop.
 *
 * R369 retires the drawing-sheet composition (the 9 reference bands:
 * the pinned journey map, the drafting frame, the registration marks,
 * the mono-bracket indices, the grain film). The old section tree stays
 * on disk for one commit while this surface is verified, then leaves in
 * the r369 cleanup batch (see docs/redesign/r369/LEDGER.md).
 */
import { Navigate } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useThemeSync } from '../components/layout/ThemeToggle';
import { useAuthStore } from '../stores/auth.store';
import { shouldPlayIntro, introEnvironment } from '../lib/motion/introGate';
import { loaderOrchestrator } from '../lib/loaderOrchestrator';

const ExperienceShell = lazy(() => import('../components/landing/experience/ExperienceShell'));
import {
  CarouselBand,
  CtaBand,
  EmblemsBand,
  FaqBand,
  Footer,
  HabitsBand,
  Hero,
  LandingNav,
  Marquee,
  Preloader,
  PrinciplesBand,
  ProgressBand,
  SectionIndex,
  ShowcaseBand,
  StarsBand,
  revealAllNow,
  useAmbientPause,
} from '../components/landing/r369';
import { CollectionUI, ProductsUI, RetailUI, TasteUI } from '../components/landing/sections';
import '../styles/landing/r369.css';

export default function LandingPage() {
  useThemeSync();
  useAmbientPause();

  /* r369 — the reveal can never hide content for a reader who did not
   * scroll into it: printing and a mid-page deep link both reveal. */
  useEffect(() => {
    const onPrint = () => revealAllNow();
    window.addEventListener('beforeprint', onPrint);
    let raf = 0;
    if (window.location.hash) {
      revealAllNow();
      /* the page mounts after the browser's own hash jump ran, so land the
       * deep link once the section exists, then once more when the fonts
       * settle the layout. Native, instant, and only if the reader has not
       * already moved. */
      const id = decodeURIComponent(window.location.hash.slice(1));
      let moved = false;
      const mark = () => { moved = true; };
      window.addEventListener('wheel', mark, { passive: true, once: true });
      window.addEventListener('touchstart', mark, { passive: true, once: true });
      window.addEventListener('keydown', mark, { once: true });
      let tries = 0;
      const land = () => {
        const el = id ? document.getElementById(id) : null;
        if (el) {
          el.scrollIntoView({ block: 'start' });
        } else if (tries < 30) {
          tries += 1;
          raf = requestAnimationFrame(land);
        }
      };
      raf = requestAnimationFrame(land);
      void document.fonts?.ready.then(() => {
        if (!moved) land();
      });
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('beforeprint', onPrint);
    };
  }, []);
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  const redirectHome =
    isHydrated && user
      ? user.role === 'TEACHER' ? '/teacher/dashboard'
      : user.role === 'ADMIN' ? '/admin/dashboard'
          : user.role === 'QUALITY' ? '/quality/dashboard'
            : user.role === 'OWNER' ? '/owner/dashboard'
              : '/student/dashboard'
      : null;

  const [introPlaying, setIntroPlaying] = useState(() => {
    try {
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      /* the boot Splash already plays the mark's full beat: never a second one */
      if (loaderOrchestrator.getSnapshot().fullscreen === 'splash') return false;
      return shouldPlayIntro(
        typeof sessionStorage !== 'undefined' ? sessionStorage : null,
        reduced,
        introEnvironment(),
      );
    } catch {
      return false;
    }
  });

  /* r162 → r164b (kept): warm BOTH auth boundaries while the visitor
   * reads the hero — on intent (pointer/focus on a /auth link) plus a
   * late idle fallback, so the door is instant without spending the
   * first scroll's budget. */
  useEffect(() => {
    if (redirectHome || !import.meta.env.PROD) return undefined;
    let warmed = false;
    let lastScrollAt = 0;
    const onScrollSeen = () => { lastScrollAt = performance.now(); };
    const idleRun = (fn: () => void) => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 2000 });
      else window.setTimeout(fn, 0);
    };
    /* r387 P: the two chunk evaluations (~100ms at 4x CPU, measured as
     * the one long task of a landing scroll run, fn "warm") now run in
     * separate idle tasks and never while the page is being scrolled. */
    const warm = () => {
      if (warmed) return;
      if (performance.now() - lastScrollAt < 600) {
        idle = window.setTimeout(warm, 600);
        return;
      }
      warmed = true;
      idleRun(() => {
        void import('./AuthPage').catch(() => undefined);
        idleRun(() => { void import('./RegisterPage').catch(() => undefined); });
      });
    };
    const onIntent = (e: Event) => {
      const t = e.target as Element | null;
      if (t?.closest?.('a[href*="/auth"]')) {
        lastScrollAt = 0;
        warm();
      }
    };
    document.addEventListener('pointerdown', onIntent, { passive: true });
    document.addEventListener('focusin', onIntent);
    window.addEventListener('scroll', onScrollSeen, { passive: true });
    let idle = window.setTimeout(warm, 15000);
    return () => {
      document.removeEventListener('pointerdown', onIntent);
      document.removeEventListener('focusin', onIntent);
      window.removeEventListener('scroll', onScrollSeen);
      window.clearTimeout(idle);
    };
  }, [redirectHome]);

  /* the warm ground is the page's own; drop the retired grain film and
     any legacy landing classes the old composition left on <body>. */
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.classList.remove('ula-grain');
    document.body.classList.add('w369-active');
    return () => document.body.classList.remove('w369-active');
  }, []);

  const [expActive, setExpActive] = useState(false);
  /* r397 P5 · D1 — the covered document's inert seat: while the
   * experience layer is up, .w369 goes inert AND aria-hidden (the
   * full-screen-layer practice: inert removes it from focus/pointer,
   * aria-hidden from the accessibility tree — screen readers and role
   * queries must never traverse the page behind the experience).
   * React's TS DOM types in this repo don't carry `inert` yet, so both
   * toggle via the ref. */
  const docRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const doc = docRef.current;
    if (!doc) return undefined;
    doc.toggleAttribute('inert', expActive);
    doc.setAttribute('aria-hidden', expActive ? 'true' : 'false');
    return () => {
      doc.removeAttribute('inert');
      doc.removeAttribute('aria-hidden');
    };
  }, [expActive]);

  /* Progressive enhancement (r397 P5 · D1): The Ulara Experience mounts
   * OVER the always-mounted semantic document for the ORDINARY visitor —
   * a fixed layer, never a replacement (the .w369 DOM stays crawlable
   * and the guest-landing journey's h1/CTA stays live) — arming only
   * after a real idle window (IDLE_MS with no pointer/key/wheel/touch/
   * focus activity, and never while the intro beat or the boot splash
   * is still playing): a visitor who starts clicking «أنشئ حسابك» right
   * away keeps the plain document.
   *
   * `?seed=` is the deterministic experience HARNESS (the T2/T1/T0
   * ladder seat): an explicit single-purpose invocation, so the
   * experience takes the page SOLO — the document unmounts for the
   * ride (the measured reason: the document's live background work
   * (query polling, timers, reveal observers) steals the main loop
   * from the software-rendered WebGL experience and rides the 45s
   * journey budget), arming at once, no idle window. Skipping (or
   * `?mode=doc` / the skip flag) hands the page straight back either
   * way. */
  const [expSolo, setExpSolo] = useState(false);
  useEffect(() => {
    if (redirectHome || typeof window === 'undefined') return undefined;
    let cancelled = false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'doc') return undefined;
      if (sessionStorage.getItem('ulara-exp-skip') === '1') return undefined;
      /* the harness's explicit invocation: solo mode, arm at once */
      if (params.has('seed')) { if (!cancelled) setExpSolo(true); return undefined; }
    } catch { /* ignore */ }

    const IDLE_MS = 4000;
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(tryActivate, IDLE_MS);
    };
    const tryActivate = () => {
      /* never cover the intro beat or the boot splash — postpone */
      if (introPlaying || loaderOrchestrator.getSnapshot().fullscreen === 'splash') {
        arm();
        return;
      }
      if (!cancelled) setExpActive(true);
    };
    const postpone = () => { if (!cancelled) arm(); };
    /* visitor activity restarts the idle window */
    window.addEventListener('pointerdown', postpone, { passive: true });
    window.addEventListener('keydown', postpone);
    window.addEventListener('wheel', postpone, { passive: true });
    window.addEventListener('touchstart', postpone, { passive: true });
    window.addEventListener('focusin', postpone);
    arm();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', postpone);
      window.removeEventListener('keydown', postpone);
      window.removeEventListener('wheel', postpone);
      window.removeEventListener('touchstart', postpone);
      window.removeEventListener('focusin', postpone);
    };
    /* introPlaying is intentionally a dependency: the intro ending
     * re-arms the idle window so the layer never lands mid-beat. */
  }, [redirectHome, introPlaying]);

  /* While the experience layer is up, the document beneath is frozen:
   * overflow hidden keeps the covered page from scrolling behind the
   * fixed layer, and its subtree is not rendered (the layer is opaque
   * — nothing the visitor sees changes — while the compositor skips
   * all of the document's paint work; measured on the acts journey). */
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const on = expActive || expSolo;
    document.body.classList.toggle('w369-exp-open', on);
    return () => document.body.classList.remove('w369-exp-open');
  }, [expActive, expSolo]);

  if (redirectHome) return <Navigate to={redirectHome} replace />;

  /* The harness's solo ride: the document unmounts for the
   * deterministic measurement (see the effect above), the layer IS
   * the page. Skipping it hands the document straight back. */
  if (expSolo) {
    return (
      <Suspense fallback={<div className="w369" aria-busy="true" />}>
        <ExperienceShell
          onExitToDocument={() => {
            try {
              sessionStorage.setItem('ulara-exp-skip', '1');
            } catch { /* ignore */ }
            setExpSolo(false);
          }}
        />
      </Suspense>
    );
  }

  const year = new Date().getFullYear();

  return (
    /* r397 P5 · D1 — the semantic document NEVER unmounts; while the
     * experience layer (its sibling below, never a descendant) is up,
     * the covered document goes `inert` (removed from the accessibility
     * tree, non-focusable — toggled via docRef): a screen reader must
     * not traverse the page hidden behind a full-viewport experience,
     * and role queries stay scoped to the live layer. DOM stays crawled. */
    <>
    <div className="w369" ref={docRef}>
      {introPlaying && <Preloader onDone={() => setIntroPlaying(false)} />}

      <a href="#main" className="w369-skip">تخطَّ إلى المحتوى</a>

      <LandingNav />

      <main id="main" tabIndex={-1}>
        <Hero />
        <Marquee />
        <div className="w369-story">
          <StarsBand />
          <ProgressBand />
          <EmblemsBand />
          <HabitsBand />
          <ShowcaseBand />
          <CarouselBand />
        </div>
        <ProductsUI />
        <TasteUI />
        <PrinciplesBand />
        <CollectionUI />
        <FaqBand />
        <RetailUI />
        <CtaBand />
      </main>

      <Footer year={year} />
      <SectionIndex />
    </div>

    {/* r397 P5 · D1 — The Ulara Experience rides as a fixed layer OVER
        the always-mounted document (never a replacement), as the
        document root's SIBLING: the covered document goes inert while
        the layer is up, and the layer itself must never inherit that
        inertness. Skipping unmounts the layer and hands the same DOM
        right back. */}
    {expActive && (
      createPortal(
        <Suspense fallback={null}>
          <div className="w369-exp-layer">
            <ExperienceShell
              onExitToDocument={() => {
                try {
                  sessionStorage.setItem('ulara-exp-skip', '1');
                } catch { /* ignore */ }
                setExpActive(false);
              }}
            />
          </div>
        </Suspense>,
        document.body,
      )
    )}
    </>
  );
}
