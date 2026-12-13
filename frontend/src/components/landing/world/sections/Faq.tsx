/**
 * Faq — the question-led FAQ (SOAS-style) as a real accordion.
 *
 * Keyboard contract: each question is a button with aria-expanded +
 * aria-controls; panels animate height via grid-template-rows (never
 * display:none pops). The band closes with the funnel's faq login door
 * («سجّل دخولك»), and the last answer carries the question-led
 * register exit.
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { SeamArt } from '../worldArt';
import '../../../../styles/landing/landing-trust.css';
import '../../../../styles/landing/stage2-artdir.css';
/* r424 FAQ row pass — question/icon collision fix, calmer rows. */
import '../../../../styles/landing/landing-faq-r424.css';

interface FaqItem {
  q: string;
  a: string;
  link?: { to: string; label: string };
}

const QA: FaqItem[] = [
  {
    q: 'هل أستطيع استخدام أُلارا كطالبٍ بمفردي؟',
    a: 'نعم. أنشئ حسابًا واختر مؤسسة عرض لتجرّب المنصّة كما يراها الطالب. الحساب الكامل يرتبط بمؤسستك الجامعية حين تنضمّ إليها.',
  },
  {
    q: 'أنا مدرّس، كيف أصحّح وأتابع طلابي؟',
    a: 'لوحة المدرّس تجمع الإرسالات والدرجات وحضور كل شعبة، مع أدوات تصحيحٍ منظمة وإحصاءات صفّية جاهزة. سجّل كمدرّس في مؤسسة العرض لتجربتها.',
  },
  {
    q: 'ماذا عن خصوصية بياناتي؟',
    a: 'أُلارا مستقلة وتُستضاف لدى مالك مؤسستك؛ لا حسابات إعلانية ولا تتبّع خارجي. تفاصيل سياسة الخصوصية في صفحتها القانونية الكاملة.',
    link: { to: '/legal/privacy', label: 'اقرأ سياسة الخصوصية' },
  },
  {
    q: 'هل تعمل المنصّة على الجوال؟',
    a: 'نعم. للطلاب تطبيق جوال على أندرويد بحساب واحد، والمنصّة كلها تعمل في متصفّح الجوال بالعربية كاملةً.',
    link: { to: '/app', label: 'صفحة تطبيق الجوال' },
  },
  {
    q: 'هل تظهر أرقام حقيقية على هذه الصفحة؟',
    a: 'كل الأرقام الظاهرة في نُسخ العرض أعلاه بياناتٌ تجريبية من بيئة العرض المعزولة، ومُعلَّمة بذلك صراحةً. أرقام مؤسستك تظهر داخل حسابك فقط.',
  },
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const listRef = useRef<HTMLDivElement>(null);

  return (
    <section className="w2-faq" id="faq" aria-labelledby="w2-faq-title">
      <div className="w2-sheet-seam" data-w2-reveal aria-hidden="true">
        <SeamArt />
      </div>
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-faq-title">أسئلة يسألها الجميع</h2>
        <p className="w2-section-lede">إجابات قصيرة صريحة، والتفاصيل دائمًا في صفحاتها.</p>
      </div>
      <div className="w2-faq-list" ref={listRef}>
        {QA.map((item, i) => {
          const isOpen = open === i;
          return (
            <div className="w2-faq-item" key={item.q} data-open={isOpen ? 'true' : 'false'} data-w2-reveal>
              <h3>
                <button
                  type="button"
                  className="w2-faq-q"
                  aria-expanded={isOpen ? 'true' : 'false'}
                  aria-controls={`w2-faq-a-${i}`}
                  id={`w2-faq-q-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                >
                  <span>{item.q}</span>
                  <span className="w2-faq-icon" aria-hidden="true">+</span>
                </button>
              </h3>
              <div
                className="w2-faq-a"
                id={`w2-faq-a-${i}`}
                role="region"
                aria-labelledby={`w2-faq-q-${i}`}
                aria-hidden={!isOpen || undefined}
                {...(isOpen ? {} : { inert: '' })}
              >
                <div className="w2-faq-a-inner">
                  <p>{item.a}</p>
                  {item.link && (
                    <Link to={item.link.to} className="w2-quiet-link">
                      {item.link.label}
                      <span aria-hidden="true"> ←</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="w2-faq-more" data-w2-reveal>
        مركز المساعدة يستقبل سؤالك: <Link to="/help">زُر مركز المساعدة</Link>، أو <Link to={ROUTES.auth}>سجّل دخولك</Link> إن كان لديك حساب.
      </p>
    </section>
  );
}
