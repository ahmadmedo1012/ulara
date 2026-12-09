/**
 * Hero — r404 W1 «the university world» reborn.
 *
 * Before: a clean two-column statement beside one art blob — a standard
 * SaaS opening. After: the hero IS the world — a full-viewport illustrated
 * sky (giant sun arc, dotted orbit, rolling hills, campus plates, ribbon
 * river) on THREE parallax depths driven by pointer AND scroll, with four
 * floating product cards (mastery ring, lecture card, schedule chip,
 * result notification) breathing on gated ambient loops, a Jomhuria
 * monumental headline whose second line draws its own hand-made amber
 * underline, and a count-up stat strip that paints its truthful, labelled
 * fixture values first.
 *
 * Contracts kept (r404/public/PLAN.md): 1×ROUTES.authRegister + 1×ROUTES.auth,
 * h1.w2-hero-title aria-label, two .w2-hero-line, .w2-lede copy. The art is
 * aria-hidden; the demo cluster carries «نموذج توضيحي»; the trust row keeps
 * its «بيانات تجريبية» label. RM/coarse pointers get the finished still
 * composition — nothing is hidden without JS.
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { usePointerLife } from '../../../../lib/life/useLife';
import { countTo, reducedMotion, scrollProgress } from '../../../../lib/life/life';
import { arDigits } from '../preview/preview-data';
import { splitWords, useLifeGate, useParallax } from '../life/hooks';
import '../../../../styles/r404/landing-hero.css';

/* countTo streams raw floats into the formatter; round per frame so the
   strip never flashes long decimals (Arabic-Indic digits, tabular). */
const arCount = (n: number) => arDigits(Math.round(n));

const TITLE_LINES = ['جامعتك كلّها', 'في مسارٍ واحد.'] as const;
const STATS = [
  { to: 1042, label: 'طالبًا' },
  { to: 137, label: 'مدرّسًا' },
  { to: 342, label: 'مقررًا' },
] as const;

export default function Hero() {
  const magnet = usePointerLife<HTMLAnchorElement>('magnet');
  const parallax = useParallax<HTMLElement>();
  const skyGate = useLifeGate<HTMLDivElement>(0.35);
  const cardsGate = useLifeGate<HTMLDivElement>(0.3);
  const numRefs = useRef<(HTMLSpanElement | null)[]>([]);

  /* scroll drift: one rAF-throttled read writes --scroll-p on the hero;
     RM never writes, coarse pointers inherit pointer vars of zero. */
  useEffect(() => {
    const el = parallax.current;
    if (!el || reducedMotion()) return undefined;
    return scrollProgress(el, (p) => { el.style.setProperty('--scroll-p', p.toFixed(3)); });
  }, []);

  /* count-up: the final truthful value paints immediately (honest LCP),
     then springs from zero once on mount. RM: countTo snaps to final. */
  useEffect(() => {
    if (reducedMotion()) return;
    STATS.forEach((s, i) => {
      const el = numRefs.current[i];
      if (el) countTo(el, s.to, arCount, { duration: 1300 });
    });
  }, []);

  return (
    <section className="w2-hero r4-hero" id="top" aria-labelledby="w2-hero-title" ref={parallax}>
      {/* ── the illustrated sky: three parallax depths, decorative only ── */}
      <div className="r4-sky" ref={skyGate} aria-hidden="true">
        <svg
          className="r4-sky-svg"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          aria-hidden="true"
          style={{ overflow: 'visible' }}
        >
          {/* far: ground disc, dotted orbit, the two rolling hills */}
          <g data-depth="far">
            <circle cx="1050" cy="430" r="330" fill="var(--w-shape-mint)" opacity="0.45" />
            <circle cx="1050" cy="430" r="262" stroke="var(--w-ink)" strokeWidth="2.5" opacity="0.35" strokeDasharray="1 12" strokeLinecap="round" fill="none" />
            <path d="M-60 790 C 200 650, 430 830, 720 764 C 1000 702, 1250 838, 1520 748 L 1520 960 L -60 960 Z" fill="var(--w-shape-sky)" opacity="0.7" />
            <path d="M-80 856 C 260 766, 580 906, 920 836 C 1190 784, 1370 862, 1520 836 L 1520 990 L -80 990 Z" fill="var(--w-shape-peach)" opacity="0.75" />
          </g>
          {/* mid: the giant sun arc, the ribbon river, the campus plates */}
          <g data-depth="mid">
            <path d="M440 96 A200 200 0 0 0 240 296 L 440 296 Z" fill="var(--w-shape-sun)" opacity="0.9" />
            <circle cx="474" cy="130" r="13" fill="var(--w-shape-ink)" />
            <path
              d="M110 470 c 62 0 62 -54 124 -54 s 62 54 124 54 62 -54 124 -54"
              stroke="var(--w-shape-lilac)"
              strokeWidth="16"
              strokeLinecap="round"
              fill="none"
              pathLength={100}
              data-life-draw="ribbon"
              opacity="0.9"
            />
            <rect x="318" y="568" width="238" height="58" rx="18" fill="var(--w-shape-lilac)" opacity="0.8" />
            <rect x="342" y="522" width="186" height="58" rx="18" fill="var(--w-shape-sky)" opacity="0.85" />
            <rect x="366" y="476" width="134" height="58" rx="18" fill="var(--w-shape-sun)" opacity="0.85" />
            <circle cx="544" cy="505" r="7" fill="var(--w-shape-ink)" />
          </g>
          {/* near: the peach page, the pen, the registration dots */}
          <g data-depth="near">
            <path d="M700 636 c 27 -37 94 -51 140 -26 45 25 72 82 61 131 -9 46 -57 81 -107 80 -52 -3 -100 -39 -110 -91 -6 -32 0 -68 16 -94 Z" fill="var(--w-shape-peach)" opacity="0.8" />
            <rect x="620" y="706" width="66" height="14" rx="7" fill="var(--w-shape-ink)" transform="rotate(-24 620 706)" />
            <circle cx="706" cy="690" r="8" fill="var(--w-shape-ink)" />
            {Array.from({ length: 4 }).map((_, y) =>
              Array.from({ length: 6 }).map((_, x) => (
                <circle key={`d-${x}-${y}`} cx={960 + x * 22} cy={616 + y * 22} r="3" fill="var(--w-ink)" opacity="0.28" />
              )),
            )}
          </g>
        </svg>
      </div>

      <div className="w2-hero-inner r4-inner">
        <div className="w2-hero-copy">
          <p className="w2-eyebrow" data-w2-reveal>
            <span className="w2-eyebrow-dot" aria-hidden="true" />
            منصّة أكاديمية متكاملة · عربية أولًا
          </p>
          {/* the kinetic monumental headline: Jomhuria at display scale, word
              springs unchanged; line 2 draws its own amber underline. */}
          <h1 className="w2-hero-title" id="w2-hero-title" aria-label={TITLE_LINES.join(' ')}>
            {TITLE_LINES.map((line, li) => (
              <span className={`w2-hero-line${li === 1 ? ' r4-hero-line-u' : ''}`} key={line} aria-hidden="true" data-line={li}>
                {splitWords(line).map((w, i) => (
                  <span className="w2-hero-w" key={`${w}-${i}`} style={{ '--wi': String(i) } as React.CSSProperties}>
                    {w}
                  </span>
                ))}
                {li === 1 && (
                  <svg className="r4-underline" viewBox="0 0 300 26" fill="none" preserveAspectRatio="none" aria-hidden="true">
                    <path
                      className="r4-underline-path"
                      d="M8 17 C 58 5, 108 22, 156 13 C 204 4, 252 20, 292 12"
                      stroke="var(--w-amber)"
                      strokeWidth="7"
                      strokeLinecap="round"
                      pathLength={100}
                    />
                  </svg>
                )}
              </span>
            ))}
          </h1>
          <p className="w2-lede" data-w2-reveal data-w2-delay="2">
            أُلارا تجمع المقررات والجداول والاختبارات والنتائج في نظامٍ واحد هادئ —
            من أول محاضرة إلى الشهادة. صُمّمت للجامعات العربية، بالعربية، ولأجلها.
          </p>
          <div className="w2-hero-actions" data-w2-reveal data-w2-delay="3">
            <Link ref={magnet} to={ROUTES.authRegister} className="w2-btn w2-btn--accent w2-btn--lg">
              ابدأ الآن
            </Link>
            <Link to={ROUTES.auth} className="w2-btn w2-btn--quiet w2-btn--lg">
              تسجيل الدخول
            </Link>
          </div>
          <p className="w2-hero-trust" data-w2-reveal data-w2-delay="4">
            <bdi dir="rtl">
              <span
                className="r4-num"
                ref={(el) => { numRefs.current[0] = el; }}
              >
                {arDigits(STATS[0].to)}
              </span>{' '}
              {STATS[0].label} و
              <span className="r4-num" ref={(el) => { numRefs.current[1] = el; }}>
                {arDigits(STATS[1].to)}
              </span>{' '}
              {STATS[1].label} و
              <span className="r4-num" ref={(el) => { numRefs.current[2] = el; }}>
                {arDigits(STATS[2].to)}
              </span>{' '}
              {STATS[2].label} في بيئة العرض
            </bdi>
            <span className="w2-hero-sample">بيانات تجريبية</span>
          </p>
        </div>
      </div>

      {/* ── the floating product cards: a demo snapshot of real skins ── */}
      <div className="r4-cards" ref={cardsGate} aria-hidden="true">
        <div className="r4-card r4-card--ring" data-float="a">
          <svg viewBox="0 0 44 44" className="r4-ring" aria-hidden="true">
            <circle cx="22" cy="22" r="18" fill="none" stroke="var(--w-amber-soft)" strokeWidth="6" />
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="var(--w-amber)"
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="60 40"
              transform="rotate(-90 22 22)"
            />
          </svg>
          <div className="r4-card-body">
            <b>مسار الإتقان</b>
            <span>المحطة 12 من 20 محطة · <bdi>60٪</bdi></span>
          </div>
        </div>
        <div className="r4-card r4-card--lecture" data-float="b">
          <span className="r4-card-ico" data-tone="sky" aria-hidden="true" />
          <div className="r4-card-body">
            <b>التحليل الرياضي</b>
            <span>محاضرة اليوم · <bdi>10:30</bdi></span>
            <i className="r4-card-bar" aria-hidden="true"><i style={{ inlineSize: '64%' }} /></i>
          </div>
        </div>
        <div className="r4-card r4-card--sched" data-float="c">
          <div className="r4-card-body">
            <b>جدول اليوم</b>
            <span className="r4-chip">الإحصاء · <bdi>12:00</bdi></span>
            <span className="r4-chip">مختبر العلوم · <bdi>14:30</bdi></span>
          </div>
        </div>
        <div className="r4-card r4-card--notif" data-float="d">
          <span className="r4-card-dot" aria-hidden="true" />
          <div className="r4-card-body">
            <b>صدرت نتيجة الاختبار</b>
            <span>التحليل الرياضي · <bdi>18/20</bdi></span>
          </div>
        </div>
        <span className="r4-demo-chip">نموذج توضيحي</span>
      </div>

      <a href="#product" className="w2-hero-more" data-w2-reveal data-w2-delay="4">
        اطّلع على المنصّة
        <span className="w2-hero-more-arrow" aria-hidden="true">↓</span>
      </a>
    </section>
  );
}
