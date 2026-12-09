/**
 * Journey — «كيف تعمل أُلارا» scroll story.
 *
 * Four numbered steps on one continuous track (the ribbon motif from
 * the shape system). Reveals ride the lane-2 engine (transform/opacity
 * only, never gated on scroll-stop). The band closes with the funnel's
 * steps-scene register door — ONE primary «ابدأ الآن», no ghost.
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { ArtRibbon, SeamArt } from '../worldArt';
import { arDigits } from '../preview/preview-data';
import { useLifeGate } from '../life/hooks';

const STEPS = [
  {
    title: 'أنشئ حسابك واختر مؤسستك',
    body: 'تسجيلٌ قصير بالبريد الجامعي أو الشخصي، ثم تختار مؤسستك من قائمةٍ معتمدة — وتبدأ من بابك الصحيح: طالب، مدرّس، أو إدارة.',
  },
  {
    title: 'تابع مقرراتك وجدولك',
    body: 'لوحتك الشخصية تجمع محاضرات اليوم، الواجبات القادمة، ونسبة تقدّمك في كل مقرر — بلا تنبيهات مزعجة، فقط ما يهمّ في وقته.',
  },
  {
    title: 'اختبر نفسك باطمئنان',
    body: 'اختبارات مؤقّتة بواجهةٍ هادئة، حفظ تلقائي للإجابات، ونتائج تظهر بدرجاتٍ واضحة وتغذيةٍ راجعة من مدرّسك.',
  },
  {
    title: 'تابع مسارك حتى التخرّج',
    body: 'سجلّك الأكاديمي يتراكم فصلًا بعد فصل: المعدّل، الحضور، والإنجازات — جاهزًا للمراجعة والاعتماد وقتما تحتاجه.',
  },
] as const;

export default function Journey() {
  const ribbonGate = useLifeGate<HTMLDivElement>(0.5);
  return (
    <section className="w2-journey" id="journey" aria-labelledby="w2-journey-title">
      <div className="w2-sheet-seam" data-w2-reveal aria-hidden="true">
        <SeamArt />
      </div>
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-journey-title">كيف تبدأ رحلتك؟</h2>
        <p className="w2-section-lede">أربع خطوات هادئة تفصلك عن مسارك الكامل.</p>
      </div>
      <div className="w2-journey-cols">
        <ol className="w2-journey-track">
          {STEPS.map((s, i) => (
            <li className="w2-step" key={s.title} data-w2-reveal data-w2-delay={String(i % 2)}>
              <span className="w2-step-num" aria-hidden="true">{arDigits(i + 1)}</span>
              <div className="w2-step-body">
                <h3 className="w2-step-title">{s.title}</h3>
                <p className="w2-step-text">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="w2-journey-aside" data-w2-reveal data-w2-delay="1">
          <div className="w2-journey-art" aria-hidden="true" data-life-demo="ribbon" ref={ribbonGate}>
            <ArtRibbon w={220} h={56} />
          </div>
          <p className="w2-journey-aside-note">
            أنشئ حسابك في دقيقة واحدة — وستجد كل شيءٍ في مكان واحد منذ اللحظة الأولى.
          </p>
          <div className="w2-journey-cta">
            <Link to={ROUTES.authRegister} className="w2-btn w2-btn--primary w2-btn--lg">
              ابدأ الآن
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
