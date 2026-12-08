/**
 * Pillars — the three-pillar model (Minerva-style, lane 2).
 *
 * Question-led heading, three statements, spot art from the original
 * shape system, and ONE quiet link per pillar (routes that exist).
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { PillarArt } from '../worldArt';

const PILLARS = [
  {
    kind: 0 as const,
    question: 'كيف يتعلّم الطالب؟',
    claim: 'تعلّمٌ منظّم، لا فوضى ملفات',
    body: 'المقررات والمحاضرات والواجبات والاختبارات في مسار واحد متسلسل، مع تقدّمٍ مرئي لكل مقرر وتنبيهات هادئة قبل الاستحقاق — لا ملفات مبعثرة ولا مجموعات مراسلة.',
    link: { to: ROUTES.capabilities, label: 'استعرض المزايا' },
  },
  {
    kind: 1 as const,
    question: 'كيف تُدار الكلية؟',
    claim: 'حرم جامعيّ في لوحةٍ واحدة',
    body: 'الجداول والحضور والمختبرات والمكتبة والإعلانات تعمل كنظامٍ واحد متصل بالتقويم الأكاديمي، فتصل المعلومة إلى الطالب والمدرّس في وقتها دون وسطاء.',
    link: { to: '/campus', label: 'تجوّل في الحرم' },
  },
  {
    kind: 2 as const,
    question: 'كيف تطمئن الإدارة؟',
    claim: 'وضوحٌ يقوم على أرقامٍ حقيقية',
    body: 'تقارير الحضور والأداء وجودة الاختبارات تُبنى من بيانات المنصّة نفسها، بصلاحيات دقيقة لكل دور — من الإدارة إلى المالك إلى ضمان الجودة.',
    link: { to: '/about', label: 'تعرّف على المنصّة' },
  },
] as const;

export default function Pillars() {
  return (
    <section className="w2-pillars" id="pillars" aria-labelledby="w2-pillars-title">
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-pillars-title">ثلاثة أعمدة تحمل أُلارا</h2>
        <p className="w2-section-lede">
          الطالب والمدرّس والإدارة — ثلاث وجهات لنظامٍ واحد. كل عمود يجيب عن سؤالٍ حقيقي.
        </p>
      </div>
      <div className="w2-pillars-grid">
        {PILLARS.map((p, i) => (
          <article className="w2-pillar" key={p.question} data-w2-reveal data-w2-delay={String(i)}>
            <div className="w2-pillar-art" aria-hidden="true">
              <PillarArt kind={p.kind} />
            </div>
            <p className="w2-pillar-question">{p.question}</p>
            <h3 className="w2-pillar-claim">{p.claim}</h3>
            <p className="w2-pillar-body">{p.body}</p>
            <Link to={p.link.to} className="w2-quiet-link">
              {p.link.label}
              <span aria-hidden="true"> ←</span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
