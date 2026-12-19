/**
 * WorldLanding — the `/` surface, rebuilt to the WORLD CONTRACT.
 *
 * Composition (one continuous ground, bands on the paper ladder):
 * header → statement hero → product windows (real fixture screens) →
 * three pillars → journey story → institutions → principles → FAQ →
 * footer. The funnel contract (tests/unit/landing-funnel.test.tsx,
 * re-pinned to this surface) rides the same doors: 5 register + 5
 * login.
 *
 * Scroll is NATIVE everywhere (no JS smoothing on any pointer type —
 * the contract's phone rule, applied to desktop too for honesty).
 * Reveals are transform/opacity, IntersectionObserver-driven, never
 * scroll-stop-gated. A sticky mobile CTA respects safe areas.
 */
import { Suspense, lazy, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import '../../../styles/landing.css';
/* r424-a · A4 — phone landing band (≤768px): snap panels, hero
   fits its window in viewport one. Scoped to .w2-root inside. */
import '../../../styles/landing/landing-phone-r424.css';
import WorldPublicHeader from './WorldPublicHeader';
import Hero from './sections/Hero';
const ProductWindows = lazy(() => import('./sections/ProductWindows'));
const Pillars = lazy(() => import('./sections/Pillars'));
const Journey = lazy(() => import('./sections/Journey'));
const Institutions = lazy(() => import('./sections/Institutions'));
const Principles = lazy(() => import('./sections/Principles'));
const Faq = lazy(() => import('./sections/Faq'));
import { initWorldReveal } from './reveal';
import StageCursor from './sections/StageCursor';
import StageProgress from './sections/StageProgress';
const InkStage = lazy(() => import('./sections/InkStage'));
import { gsap, splitStageWords, stageEase, syncStageScroll } from '../../../lib/motion/stage';

/* the footer rides a lazy chunk: the landing entry stays lean */
const WorldPublicFooter = lazy(() => import('./WorldPublicFooter'));

export default function WorldLanding() {
  const rootRef = useRef<HTMLDivElement>(null);

  /* the reveal engine — scoped to this page's root */
  useEffect(() => initWorldReveal(rootRef.current), []);

  /* r420 P3b — kinetic section titles: every .w2-section-title on
     the landing rises word-by-word (masked) when its chapter
     arrives. Runs after fonts land (real metrics); zero-height
     titles (jsdom/tests) and RM keep the plain text seat. */
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let stale = false;
    const cleanups: Array<() => void> = [];
    const setup = () => {
      if (!rootRef.current) return;
      rootRef.current.querySelectorAll<HTMLElement>('.w2-section-title').forEach((title) => {
        if (title.childElementCount > 0 || title.offsetHeight === 0) return;
        const split = splitStageWords(title);
        const tween = gsap.from(split.words, {
          yPercent: 115,
          duration: 0.65,
          stagger: 0.045,
          ease: stageEase('out'),
          scrollTrigger: {
            trigger: title,
            start: 'top 86%',
            toggleActions: 'play none none none',
            once: true,
          },
        });
        cleanups.push(() => { tween.scrollTrigger?.kill(); tween.kill(); split.revert(); });
      });
    };
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => { if (!stale) setup(); }).catch(() => setup());
    } else {
      setup();
    }
    return () => { stale = true; cleanups.forEach((fn) => fn()); };
  }, []);

  /* r420 P2 — the GSAP stage sync: ScrollTrigger rides the house
     guest Lenis (fine pointers; native scroll otherwise, and the
     sync itself no-ops without a live Lenis). Refresh once fonts
     land so pins/scrubs measure the monumental face, not fallback. */
  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches;
    if (!fine) return undefined;
    const off = syncStageScroll();
    let stale = false;
    document.fonts?.ready.then(() => { if (!stale) syncStageScroll(); }).catch(() => undefined);
    return () => { stale = true; off(); };
  }, []);

  /* anchor doors: native smooth scroll only on fine pointers (the
     phone rule: native jump, nothing hijacked) */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const smooth = window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches;
    const onClick = (e: MouseEvent) => {
      /* Leave focus transfer to the browser for the skip link. The menu
         moves focus after the scroll lock releases. */
      const a = (e.target as HTMLElement).closest?.('a[href^="#"]:not(.w2-skip):not([data-w2-menu-link])') as HTMLAnchorElement | null;
      if (!a) return;
      const id = a.getAttribute('href')!.slice(1);
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      history.replaceState(null, '', `#${id}`);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, []);

  return (
    <div className="w2-root" ref={rootRef} data-past-hero="false">
      <a href="#main" className="w2-skip">تخطَّ إلى المحتوى</a>
      <StageCursor />
      <StageProgress />
      <WorldPublicHeader />
      <main id="main" tabIndex={-1} className="w2-page">
        <Hero />
        <Suspense fallback={<div className="w2-section-skeleton" aria-hidden="true" style={{minHeight:'60vh'}} />}><ProductWindows /></Suspense>
        <Suspense fallback={<div className="w2-section-skeleton" aria-hidden="true" style={{minHeight:'40vh'}} />}><Pillars /></Suspense>
        <Suspense fallback={<div className="w2-section-skeleton" aria-hidden="true" style={{minHeight:'60vh'}} />}><Journey /></Suspense>
        <Suspense fallback={<div className="w2-section-skeleton" aria-hidden="true" style={{minHeight:'40vh'}} />}><InkStage /></Suspense>
        <Suspense fallback={<div className="w2-section-skeleton" aria-hidden="true" style={{minHeight:'50vh'}} />}><Institutions /></Suspense>
        <Suspense fallback={<div className="w2-section-skeleton" aria-hidden="true" style={{minHeight:'40vh'}} />}><Principles /></Suspense>
        <Suspense fallback={<div className="w2-section-skeleton" aria-hidden="true" style={{minHeight:'40vh'}} />}><Faq /></Suspense>
        {/* r405 W1 — the sticky phone CTA lives INSIDE the main landmark
            (axe: content outside landmarks). Fixed positioning is unaffected
            by its DOM seat. */}
        <Link to={ROUTES.authRegister} className="w2-sticky-cta" aria-label="أنشئ حسابك">
          أنشئ حسابك
        </Link>
      </main>
      <Suspense fallback={<div className="w2-footer-skeleton" aria-hidden="true" />}>
        <WorldPublicFooter />
      </Suspense>
    </div>
  );
}
