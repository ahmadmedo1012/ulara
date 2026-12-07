/**
 * AndrewLanding — the r398 public surface, built to the reference's grammar.
 *
 * Measured against https://www.andrew.cards/ (docs/r398/ANDREW-MATCH.md):
 * one continuous beige ground, a fixed wordmark + MENU pill, a centred
 * editorial hero (script word over a serif headline, 26px lede, two 3px
 * pills), a hairline progress bar, a scrolling marquee line, and a split
 * band whose copy stays put while its figure passes.
 *
 * Wave 1 of the plan ships this shell: loader → header → hero → marquee →
 * split. The remaining bands (steps, tiers, faq, dark footer) arrive in
 * waves 2–3 and mount inside the same shell.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '../../../styles/andrew/andrew.css';
import MarqueeBand from './MarqueeBand';
import SplitBand from './SplitBand';
import StepsBand from './StepsBand';
import { initAndrewReveal } from './reveal';

const SECTIONS = [
  { id: 'top', label: 'البداية' },
  { id: 'life', label: 'الحياة الجامعية' },
  { id: 'steps', label: 'الخطوات' },
] as const;

export default function AndrewLanding() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState<string>('top');

  /* the loader holds one beat, then the ground is the page */
  useEffect(() => {
    const t = window.setTimeout(() => setLoaded(true), 620);
    return () => window.clearTimeout(t);
  }, []);

  /* one scroll owner: progress + the dock's active section */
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

  return (
    <div className="andrew-root" ref={rootRef} data-scrolled="false">
      {/* decorative boot moment: hidden from the a11y tree unconditionally —
          the axe `region` rule fires on its un-landmarked text otherwise */}
      <div className="andrew-loader" data-done={loaded ? 'true' : 'false'} aria-hidden="true">
        <span className="andrew-loader-mark">أُلارا</span>
        <span className="andrew-loader-rail">
          <i />
        </span>
      </div>

      <header className="andrew-header" data-on-dark="false">
        <span className="andrew-progress" aria-hidden="true">
          <i />
        </span>
        <Link to="/" className="andrew-wordmark">
          أُلارا<i>.</i>
        </Link>
        <nav aria-label="أقسام الصفحة" className="andrew-header-nav">
          <Link to="/auth" className="andrew-pill">
            ادخل
          </Link>
          <Link to="/register" className="andrew-pill andrew-pill--ghost">
            انضم
          </Link>
        </nav>
      </header>

      <nav className="andrew-dock" data-visible={current !== 'top' ? 'true' : 'false'} aria-label="التنقّل بين الأقسام">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} aria-current={current === s.id ? 'true' : 'false'}>
            <span className="andrew-dock-label">{s.label}</span>
          </a>
        ))}
      </nav>

      <main className="andrew-page">
        <section className="andrew-band andrew-hero" id="top" aria-labelledby="hero-title">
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
            <Link to="/register" className="andrew-pill">
              ابدأ الآن
            </Link>
            <a href="#grammar" className="andrew-pill andrew-pill--ghost">
              اكتشف المسار
            </a>
          </div>
          <span className="andrew-hero-rule andrew-reveal" data-delay="3" aria-hidden="true" />
        </section>

        <MarqueeBand />
        <SplitBand />
        <StepsBand />
      </main>
    </div>
  );
}
