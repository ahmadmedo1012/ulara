import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import './terminal-interactive.css';

const topics = [
  { key: 'platform', label: 'عن المنصة', items: [
    { q: 'ما أُلارا؟', a: 'منظومة جامعية بالعربية تجمع الجداول والمحاضرات والواجبات والاختبارات والحضور والدرجات. لكل دور مساحة عمل تناسب مسؤولياته.' },
    { q: 'هل أستطيع تجربة أُلارا كطالب؟', a: 'يمكنك إنشاء حساب واختيار مؤسسة عرض لتجربة المنصّة كما يراها الطالب. يرتبط الحساب الجامعي بمؤسستك عند الانضمام إليها.', to: ROUTES.authRegister, link: 'افتح نموذج التسجيل' },
  ] },
  { key: 'value', label: 'القيمة', items: [
    { q: 'كيف يتابع المدرّس طلابه؟', a: 'تجمع لوحة المدرّس الإرسالات والدرجات والحضور حسب الشعبة، مع أدوات تصحيح وإحصاءات صفية في المساحة نفسها.' },
    { q: 'هل تقدير الساعات ضمان؟', a: 'لا. الحاسبة نموذج توضيحي يعتمد على مدخلاتك. نتائج الاستخدام الفعلي تختلف بحسب الإجراءات ونطاق التطبيق.' },
  ] },
  { key: 'launch', label: 'التطبيق', items: [
    { q: 'كيف أبدأ في جامعتي؟', a: 'ابدأ بإنشاء حساب واختيار مؤسستك. إذا لم تكن جاهزة للانضمام بعد، يمكنك البدء بمؤسسة العرض.', to: ROUTES.authRegister, link: 'ابدأ التسجيل' },
    { q: 'هل تعمل المنصّة على الجوال؟', a: 'يمكنك استخدام المنصّة في متصفّح الجوال. صفحة التطبيق تعرض خيارات التثبيت المتاحة حاليًا.', to: '/app', link: 'صفحة تطبيق الجوال' },
  ] },
  { key: 'operations', label: 'التشغيل', items: [
    { q: 'ماذا عن خصوصية بياناتي؟', a: 'تعرّف على طريقة التعامل مع البيانات والخيارات المتاحة لك في سياسة الخصوصية.', to: '/legal/privacy', link: 'اقرأ سياسة الخصوصية' },
    { q: 'أين أجد المساعدة؟', a: 'يضم مركز المساعدة شروحات للعمل على المنصّة. بعد تسجيل الدخول، يمكنك استخدام خيار الإبلاغ عن مشكلة في حسابك.', to: '/help', link: 'زُر مركز المساعدة' },
  ] },
];

export default function TerminalFaq() {
  const id = useId();
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  function select(index: number) {
    if (active === index) return;
    setActive(index);
    setExpanded(0);
  }

  function tabKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = topics.length - 1;
    const next = event.key === 'ArrowLeft' ? (index + 1) % topics.length
      : event.key === 'ArrowRight' ? (index + last) % topics.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? last : null;
    if (next === null) return;
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  }

  return <section id="faq" className="terminal-interactive terminal-faq" dir="rtl" aria-labelledby={`${id}-title`}>
    <div className="terminal-shell terminal-grid terminal-faq-grid">
      <header className="terminal-faq-heading" data-terminal-arrival="rule">
        <div className="terminal-interactive-index"><span aria-hidden="true">S10</span> دليل المنصّة</div>
        <h2 id={`${id}-title`} data-terminal-reveal>الأسئلة الشائعة</h2>
        <p>ما تحتاج إلى معرفته قبل أن تبدأ.</p>
      </header>
      <div className="terminal-faq-interaction">
        <div role="tablist" aria-label="موضوعات الأسئلة" className="terminal-faq-tabs">
          {topics.map(({ key, label }, index) => <button key={key} ref={node => { tabs.current[index] = node; }}
            className="terminal-faq-tab" id={`${id}-${key}-tab`} type="button" role="tab"
            tabIndex={active === index ? 0 : -1} aria-controls={`${id}-${key}-panel`} aria-selected={active === index}
            onClick={() => select(index)} onKeyDown={event => tabKeys(event, index)}>{label}</button>)}
        </div>
        {topics.map(({ key, items }, tabIndex) => <div key={key} role="tabpanel" className="terminal-faq-panel" id={`${id}-${key}-panel`} aria-labelledby={`${id}-${key}-tab`} hidden={active !== tabIndex}>
          {items.map(({ q, a, to, link }, index) => {
            const open = active === tabIndex && expanded === index;
            const questionId = `${id}-${key}-q${index}`;
            return <div className="terminal-faq-row" data-expanded={open} key={q}>
              <h3><button type="button" className="terminal-faq-question" id={questionId} aria-expanded={open} aria-controls={`${questionId}-a`} onClick={() => setExpanded(open ? null : index)}>
                <bdi className="terminal-faq-row-index" dir="ltr" aria-hidden="true">0{index + 1}</bdi><span>{q}</span><Plus size={24} aria-hidden="true" />
              </button></h3>
              <div id={`${questionId}-a`} role="region" aria-labelledby={questionId} aria-hidden={!open} className="terminal-faq-answer">
                <div><p>{a}</p>{to && <Link className="terminal-contact-about" to={to} tabIndex={open ? 0 : -1}>{link} <ArrowLeft size={15} aria-hidden="true" /></Link>}</div>
              </div>
            </div>;
          })}
        </div>)}
      </div>
    </div>
  </section>;
}
