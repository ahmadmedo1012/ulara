/**
 * Hero — the statement hero (lane 2 world rebuild).
 *
 * One confident Arabic sentence, one primary tactile CTA, one ghost
 * login, original flat-shape art beside the statement — never behind
 * it at reading density. No photographic LCP risk: the art is inline
 * SVG, the text paints immediately. The trust row uses ONLY fixture
 * numbers, marked «بيانات تجريبية».
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { HeroArt } from '../worldArt';
import { arDigits } from '../preview/preview-data';

export default function Hero() {
  return (
    <section className="w2-hero" id="top" aria-labelledby="w2-hero-title">
      <div className="w2-hero-inner">
        <div className="w2-hero-copy">
          <p className="w2-eyebrow" data-w2-reveal>
            <span className="w2-eyebrow-dot" aria-hidden="true" />
            منصّة أكاديمية متكاملة · عربية أولًا
          </p>
          <h1 className="w2-hero-title" id="w2-hero-title" data-w2-reveal data-w2-delay="1">
            جامعتك كلّها
            <br />
            في مسارٍ واحد.
          </h1>
          <p className="w2-lede" data-w2-reveal data-w2-delay="2">
            أُلارا تجمع المقررات والجداول والاختبارات والنتائج في نظامٍ واحد هادئ —
            من أول محاضرة إلى الشهادة. صُمّمت للجامعات العربية، بالعربية، ولأجلها.
          </p>
          <div className="w2-hero-actions" data-w2-reveal data-w2-delay="3">
            <Link to={ROUTES.authRegister} className="w2-btn w2-btn--accent w2-btn--lg">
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
        <div className="w2-hero-art" data-w2-reveal data-w2-delay="2">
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
