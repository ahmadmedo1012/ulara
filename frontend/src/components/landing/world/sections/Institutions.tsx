/**
 * Institutions — the programme/institution cards band.
 *
 * Real showcase institutions from the hermetic fixtures (marked
 * sample), each card with chips (the shape system's pill chips). The
 * band owns the funnel's tiers-scene doors: ONE primary register CTA
 * «ابدأ مع مؤسستك» + the fine-print login «سجّل دخولك».
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { PREVIEW_INSTITUTIONS } from '../preview/preview-data';
import { SeamArt } from '../worldArt';
import '../../../../styles/landing/stage2-artdir.css';
/* r424 institutions compose pass — filled plates, one band CTA. */
import '../../../../styles/landing/landing-institutions-r424.css';

export default function Institutions() {
  return (
    <section className="w2-institutions" id="institutions" aria-labelledby="w2-institutions-title">
      <div className="w2-sheet-seam" data-w2-reveal data-flip="true" aria-hidden="true">
        <SeamArt flip />
      </div>
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-institutions-title">ابدأ من مؤسستك</h2>
        <p className="w2-section-lede">
          أُلارا تعمل عبر مؤسسات التعليم العالي. هذه نماذج عرضٍ كاملة يمكنك تجربتها بحسابٍ جديد.
        </p>
      </div>
      <div className="w2-inst-grid">
        {PREVIEW_INSTITUTIONS.map((inst, i) => (
          <article className="w2-inst-card" key={inst.slug} data-w2-reveal data-w2-delay={String(i)}>
            <span className="w2-inst-mark" aria-hidden="true">
              {inst.name.slice(0, 1)}
            </span>
            <h3 className="w2-inst-name">{inst.name}</h3>
            <p className="w2-inst-about">{inst.about}</p>
            <p className="w2-inst-try">
              <span>جرّب من مقعد الطالب</span>
              <span>كليات ومقررات واختبارات كاملة</span>
            </p>
            <div className="w2-inst-chips">
              <span className="w2-chip">{inst.note}</span>
              <span className="w2-chip">بيانات تجريبية</span>
            </div>
            {/* r415: the route-string seat (lib/routes.ts) — the literal
                rode the template while ROUTES.colleges existed beside
                it; a future colleges path change would break every
                institution link silently. */}
            <Link to={`${ROUTES.colleges}/${inst.slug}`} className="w2-quiet-link">
              صفحة المؤسسة
              <span aria-hidden="true"> ←</span>
            </Link>
          </article>
        ))}
      </div>
      <div className="w2-inst-cta" data-w2-reveal>
        <p className="w2-inst-cta-copy">
          <b>مؤسستك غير موجودة؟</b>
          <span>أنشئ حسابك واختر مؤسستك من القائمة، أو ابدأ التجربة فورًا من أي بطاقة أعلاه.</span>
        </p>
        <div className="w2-inst-cta-actions">
          <Link to={ROUTES.authRegister} className="w2-btn w2-btn--primary w2-btn--lg">
            ابدأ مع مؤسستك
          </Link>
          <p className="w2-inst-fine">
            لديك حساب؟ <Link to={ROUTES.auth}>سجّل دخولك</Link> واختر مؤسستك من لوحتك.
          </p>
        </div>
      </div>
    </section>
  );
}
