/**
 * Hero — the statement hero (lane 2 world rebuild → life round).
 *
 * One confident Arabic sentence — now KINETIC at the WORD level only
 * (Intl.Segmenter; letters never split, shaping stays intact) — one
 * primary tactile CTA with magnetic pull (fine pointers only), one
 * ghost login, original flat-shape art in depth layers beside the
 * statement. No photographic LCP risk: the art is inline SVG, the
 * text paints immediately. The trust row uses ONLY fixture numbers,
 * marked «بيانات تجريبية».
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { usePointerLife } from '../../../../lib/life/useLife';
import { HeroArt } from '../worldArt';
import { arDigits } from '../preview/preview-data';
import { splitWords, useLifeGate, useParallax } from '../life/hooks';

const TITLE_LINES = ['جامعتك كلّها', 'في مسارٍ واحد.'] as const;

export default function Hero() {
  const magnet = usePointerLife<HTMLAnchorElement>('magnet');
  const parallax = useParallax<HTMLElement>();
  const artGate = useLifeGate<HTMLDivElement>(0.5);

  return (
    <section className="w2-hero" id="top" aria-labelledby="w2-hero-title" ref={parallax}>
      <div className="w2-hero-inner">
        <div className="w2-hero-copy">
          <p className="w2-eyebrow" data-w2-reveal>
            <span className="w2-eyebrow-dot" aria-hidden="true" />
            منصّة أكاديمية متكاملة · عربية أولًا
          </p>
          {/* the kinetic headline: word-level spans are aria-hidden, the
              full sentence rides the h1's aria-label — screen readers
              hear one clean sentence, sighted users see it settle.
              Words own the entrance (no reveal wrapper → no double
              motion); the block paints immediately (LCP-safe). */}
          <h1 className="w2-hero-title" id="w2-hero-title" aria-label={TITLE_LINES.join(' ')}>
            {TITLE_LINES.map((line, li) => (
              <span className="w2-hero-line" key={line} aria-hidden="true" data-line={li}>
                {splitWords(line).map((w, i) => (
                  <span className="w2-hero-w" key={`${w}-${i}`} style={{ '--wi': String(i) } as React.CSSProperties}>
                    {w}
                  </span>
                ))}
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
              {arDigits(1042)} طالبًا و{arDigits(137)} مدرّسًا و{arDigits(342)} مقررًا في بيئة العرض
            </bdi>
            <span className="w2-hero-sample">بيانات تجريبية</span>
          </p>
        </div>
        <div className="w2-hero-art" ref={artGate}>
          <HeroArt className="w2-hero-art-svg" />
        </div>
      </div>
      <a href="#product" className="w2-hero-more" data-w2-reveal data-w2-delay="4">
        اطّلع على المنصّة
        <span className="w2-hero-more-arrow" aria-hidden="true">↓</span>
      </a>
    </section>
  );
}
