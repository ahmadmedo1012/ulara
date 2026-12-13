/**
 * Principles — the credibility band.
 *
 * No invented numbers, no fake logos, no testimonials: only real
 * product properties, each verifiable in the product itself (Arabic
 * RTL first, self-hosted privacy, calm honest copy, AA themes).
 */
import { PostArt } from '../worldArt';
import '../../../../styles/landing/landing-trust.css';
import '../../../../styles/landing/stage2-artdir.css';
import '../../../../styles/landing/landing-rhythm-r422.css';

const PRINCIPLES = [
  {
    title: 'العربية أولًا، لا ترجمةً لاحقة',
    body: 'كل شاشة صُمّمت من اليمين إلى اليسار أصلًا: تخطيط عربي، خطوط عربية، وأرقام عربية في كل الأماكن.',
  },
  {
    title: 'خصوصيتك داخل أسوار جامعتك',
    body: 'أُلارا نظام مستقل يستضيفه مالك المؤسسة بنفسه. بيانات الطلاب لا تُرسل إلى خدمات إعلانية ولا إلى طرفٍ ثالث.',
  },
  {
    title: 'هادئة بلا ضجيج',
    body: 'لا شارات صراخ ولا إشعارات تتراكم: التنبيه يصل حين يهمّ، والواجهة تصمت حين لا يوجد جديد.',
  },
  {
    title: 'مظهرٌ واحد في النهار والليل',
    body: 'نظام ألوانٍ واحد متّسق في الوضعين الفاتح والداكن، بتباينٍ يحقّق معيار AA في كل النصوص.',
  },
] as const;

export default function Principles() {
  return (
    <section className="w2-principles" aria-labelledby="w2-principles-title">
      <div className="w2-principles-art" aria-hidden="true" data-w2-reveal>
        <span className="w2-principles-word">أُلارا<i>.</i></span>
        <PostArt />
      </div>
      <div className="w2-principles-copy" data-w2-reveal data-w2-delay="1">
        <h2 className="w2-section-title" id="w2-principles-title">مبادئ لا نتخلى عنها</h2>
        <p className="w2-section-lede">
          وعودنا موثّقة في صفحات حقيقية، اطّلع عليها بنفسك.
        </p>
        <ul className="w2-principles-list">
          {PRINCIPLES.map((p) => (
            <li key={p.title}>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
