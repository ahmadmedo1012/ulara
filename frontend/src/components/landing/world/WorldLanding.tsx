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
import WorldPublicHeader from './WorldPublicHeader';
import Hero from './sections/Hero';
import ProductWindows from './sections/ProductWindows';
import Pillars from './sections/Pillars';
import Journey from './sections/Journey';
import Institutions from './sections/Institutions';
import Principles from './sections/Principles';
import Faq from './sections/Faq';
import { initWorldReveal } from './reveal';

/* the footer rides a lazy chunk: the landing entry stays lean */
const WorldPublicFooter = lazy(() => import('./WorldPublicFooter'));

export default function WorldLanding() {
  const rootRef = useRef<HTMLDivElement>(null);

  /* the reveal engine — scoped to this page's root */
  useEffect(() => initWorldReveal(rootRef.current), []);

  /* anchor doors: native smooth scroll only on fine pointers (the
     phone rule: native jump, nothing hijacked) */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const fine = window.matchMedia?.('(pointer: fine)').matches ?? true;
    const onClick = (e: MouseEvent) => {
      /* menu section links are handled by WorldPublicHeader (after the
         scroll lock releases) — skip them here */
      const a = (e.target as HTMLElement).closest?.('a[href^="#"]:not([data-w2-menu-link])') as HTMLAnchorElement | null;
      if (!a) return;
      const id = a.getAttribute('href')!.slice(1);
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: fine ? 'smooth' : 'auto', block: 'start' });
      history.replaceState(null, '', `#${id}`);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, []);

  return (
    <div className="w2-root" ref={rootRef} data-past-hero="false">
      <a href="#main" className="w2-skip">تخطَّ إلى المحتوى</a>
      <WorldPublicHeader />
      <main id="main" tabIndex={-1} className="w2-page">
        <Hero />
        <ProductWindows />
        <Pillars />
        <Journey />
        <Institutions />
        <Principles />
        <Faq />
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
