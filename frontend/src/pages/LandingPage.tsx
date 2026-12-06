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
import { lazy, Suspense, useEffect, useState } from 'react';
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

  /* Progressive enhancement: mount The Ulara Experience after first paint + idle
   * unless ?mode=doc or user explicitly skipped to the semantic document. */
  useEffect(() => {
    if (redirectHome || typeof window === 'undefined') return undefined;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'doc') return undefined;
      if (sessionStorage.getItem('ulara-exp-skip') === '1') return undefined;
    } catch { /* ignore */ }
    const id = window.setTimeout(() => setExpActive(true), 60);
    return () => window.clearTimeout(id);
  }, [redirectHome]);

  if (redirectHome) return <Navigate to={redirectHome} replace />;

  const year = new Date().getFullYear();

  if (expActive) {
    return (
      <Suspense fallback={<div className="w369" aria-busy="true" />}>
        <ExperienceShell
          onExitToDocument={() => {
            try {
              sessionStorage.setItem('ulara-exp-skip', '1');
            } catch { /* ignore */ }
            setExpActive(false);
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="w369">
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
  );
}
