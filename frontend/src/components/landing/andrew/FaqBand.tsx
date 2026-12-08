/**
 * FaqBand — plan §3 #14: «الأسئلة الشائعة» with tabs + accordion, the
 * reference's FAQ grammar on our ground.
 *
 * The questions are the landing's own measured copy (r369 FAQ) regrouped
 * into three tabs — المسار والإتقان / الخصوصية والبيانات / الانضمام
 * والتطبيق — plus the two identity answers the footer statement already
 * states (nothing invented). One login affordance closes the band (its
 * single ROUTES.auth occurrence; counts are law in
 * tests/unit/landing-funnel.test.tsx).
 *
 * Tabs are a real ARIA tablist (roving arrows, aria-selected, one
 * panel), and the questions ride native <details name="…"> so the
 * browser owns the exclusive-open behaviour. Arithmetic in
 * `styles/andrew/faq.css`.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { initAndrewReveal } from './reveal';
import '../../../styles/andrew/faq.css';

type FaqItem = { q: string; a: string };
type FaqTab = { id: string; label: string; items: readonly FaqItem[] };

const TABS: readonly FaqTab[] = [
  {
    id: 'path',
    label: 'المسار والإتقان',
    items: [
      {
        q: 'كيف تُحسب نقاط الإتقان؟',
        a: 'تُحسب من الإنجاز المسجَّل وحده — إتمام الواجب، تسليم الاختبار، حضور المحاضرة — وتظهر فور تسجيله، بلا إدخال يدوي.',
      },
      {
        q: 'هل يمكن للطالب رؤية تقدّمه في كل مقرّر؟',
        a: 'نعم. لكل مقرّر تقدّمه الخاص، ومصفوفة الإتقان تُظهر الدرجات والمواضيع التي أتقنتها والتي تحتاج مراجعة.',
      },
      {
        q: 'ماذا يحدث لسلسلة النشاط إن غاب الطالب يومًا؟',
        a: 'تتوقّف ولا تُعاقب: تعود من حيث توقّفت مع اليوم التالي. الغاية قياس الانتظام، لا معاقبة الانقطاع.',
      },
      {
        q: 'هل الشهادات معتمدة؟',
        a: 'شهادات إكمال المقرّر تُصدرها المنصّة وتوثّق داخل حسابك. الاعتماد الرسمي يبقى بيد مؤسستك وسياساتها.',
      },
    ],
  },
  {
    id: 'privacy',
    label: 'الخصوصية والبيانات',
    items: [
      {
        q: 'من يرى بياناتي داخل المقرّر؟',
        a: 'عضو الهيئة يرى إنجازك داخل المقرّر الذي يُدرّسه، والإدارة ترى مؤشّرات مُجمّعة. لا أحد خارج مؤسستك يرى صفّك، والتفاصيل في سياسة الخصوصية.',
      },
      {
        q: 'هل أستطيع حذف حسابي؟',
        a: 'نعم، من إعدادات حسابك مباشرة. الحذف يُزيل بياناتك الشخصية، ويُبقي ما تفرضه مؤسستك من سجلات أكاديمية رسمية، وهذا موضّح في صفحة «بياناتك».',
      },
    ],
  },
  {
    id: 'join',
    label: 'الانضمام والتطبيق',
    items: [
      {
        q: 'هل تعمل أُلارا على الجوّال؟',
        a: 'نعم — تطبيق أندرويد و iOS، والواجهة تعمل كذلك في متصفّح الجوّال بالكامل بالعربية ومن اليمين إلى اليسار.',
      },
      {
        q: 'من يمكنه إنشاء حساب؟',
        a: 'الطالب وعضو الهيئة التعليمية ومنسّق الكلية يسجّلون ببريدهم الجامعي، والمؤسسة تفتح مساحة عملها الخاصة بها — وكل دور يرى ما يخصّه فقط.',
      },
      {
        q: 'هل أُلارا تابعة لجامعة معيّنة؟',
        a: 'لا. منصّة تعليمية تقنية مستقلّة لا تنتمي إلى أيّ مؤسسة تعليمية ولا تمثّلها؛ وبيانات العرض داخلها تخصّ «مساحة عمل أُلارا التجريبية» — مساحة اصطناعية بالكامل لأغراض العرض.',
      },
    ],
  },
] as const;

export default function FaqBand() {
  const rootRef = useRef<HTMLElement>(null);
  const [tab, setTab] = useState(0);

  useEffect(() => initAndrewReveal(rootRef.current), []);

  const active = TABS[tab];
  if (!active) return null;

  return (
    <section ref={rootRef} id="faq" className="andrew-band andrew-band--tall andrew-faq">
      <div className="andrew-shell">
        <div className="andrew-faq-head">
          <p className="andrew-eyebrow andrew-reveal">الأسئلة الشائعة</p>
          <h2 className="andrew-h2 andrew-reveal" data-delay="1">
            قبل أن تبدأ
          </h2>
        </div>

        <div
          className="andrew-faq-tabs andrew-reveal"
          role="tablist"
          aria-label="مجموعات الأسئلة"
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setTab((t) => (t + 1) % TABS.length);
            if (e.key === 'ArrowRight') setTab((t) => (t + TABS.length - 1) % TABS.length);
          }}
        >
          {TABS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`andrew-faq-tab-${t.id}`}
              aria-selected={i === tab ? 'true' : 'false'}
              aria-controls={`andrew-faq-panel-${t.id}`}
              tabIndex={i === tab ? 0 : -1}
              className="andrew-faq-tab"
              onClick={() => setTab(i)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          className="andrew-reveal"
          role="tabpanel"
          id={`andrew-faq-panel-${active.id}`}
          aria-labelledby={`andrew-faq-tab-${active.id}`}
        >
          <div className="andrew-faq-list">
            {active.items.map((item, i) => (
              <details key={item.q} className="andrew-faq-item" open={i === 0}>
                <summary className="andrew-faq-q">
                  <span>{item.q}</span>
                  <i aria-hidden="true" />
                </summary>
                <p className="andrew-faq-a">{item.a}</p>
              </details>
            ))}
          </div>
        </div>

        <div className="andrew-faq-more andrew-reveal">
          <p className="andrew-faq-more-title">
            هل بقي لديك <i className="andrew-faq-more-script">سؤال</i>؟
          </p>
          <p className="andrew-faq-more-body">اسأل ذكاء أُلارا، أو وجّه سؤالك لفريق الدعم مباشرة — والأسئلة الأخرى في مركز المساعدة.</p>
          <div className="andrew-faq-more-actions">
            <Link to="/contact" className="andrew-pill">
              اطرح سؤالك
            </Link>
            <span className="andrew-faq-more-line">
              لديك حساب؟ <Link to={ROUTES.auth}>سجّل دخولك</Link>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
