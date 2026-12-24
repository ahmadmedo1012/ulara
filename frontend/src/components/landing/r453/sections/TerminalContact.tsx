import { useId, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Clipboard, Clock3, Gauge, ScanSearch } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import './terminal-interactive.css';

const options = ['جلسة تعريف', 'عرض المنصة', 'تجربة تشغيلية في جامعتك', 'أخرى'];
const formLabels = { name: 'الاسم', role: 'الدور', phone: 'الهاتف', email: 'البريد', university: 'الجامعة', topic: 'كيف نساعدك؟', notes: 'ملاحظات' };

export default function TerminalContact() {
  const uid = useId();
  const form = useRef<HTMLFormElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState(false);
  const [topic, setTopic] = useState('');
  const [copyState, setCopyState] = useState('');
  const copyVersion = useRef(0);
  const navigate = useNavigate();

  function openRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get('name') ?? '').trim();
    if (!fullName) {
      setNameError(true);
      nameInput.current?.focus();
      return;
    }
    navigate(ROUTES.authRegister, {
      state: { terminalRegistration: { fullName, email: String(data.get('email') ?? '').trim() } },
    });
  }

  function invalidateCopyFeedback() {
    copyVersion.current += 1;
    setCopyState('');
  }

  function selectTopic(value: string) {
    if (topic === value) return;
    setTopic(value);
    invalidateCopyFeedback();
  }

  async function copyBrief() {
    if (!form.current) return;
    // Only the latest copy of the current draft can report an outcome.
    const version = ++copyVersion.current;
    const data = new FormData(form.current);
    const lines = Object.entries(formLabels).flatMap(([field, label]) => {
      const value = String(data.get(field) ?? '').trim();
      return value ? [`${label}: ${value}`] : [];
    });
    if (lines.length === 0) { setCopyState('أضف تفاصيل الطلب قبل نسخها.'); return; }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      if (version === copyVersion.current) setCopyState('نُسخ ملخص الطلب. لم تُرسل بياناتك.');
    } catch {
      if (version === copyVersion.current) setCopyState('تعذّر النسخ. يمكنك تحديد النص ونسخه يدويًا.');
    }
  }

  return <section className="terminal-interactive terminal-contact" id="contact" dir="rtl" aria-labelledby={`${uid}-title`}>
    <svg viewBox="0 0 1200 30" preserveAspectRatio="none" className="terminal-contact-notch" aria-hidden="true"><path d="M0 30h172C202 30 210 9 242 9h716c32 0 40 21 70 21h172v1H0z" /></svg>
    <div className="terminal-shell">
      <header className="terminal-interactive-heading terminal-contact-heading" data-terminal-arrival="rule">
        <div className="terminal-interactive-index"><span aria-hidden="true">S09</span> التواصل والتسجيل المبكر</div>
        <h2 id={`${uid}-title`} data-terminal-reveal>تواصل معنا</h2>
        <p>حضّر طلبك، ثم افتح التسجيل المبكر. لا يُرسل هذا القسم رسالةً.</p>
      </header>
      <div className="terminal-grid terminal-contact-grid">
        <div className="terminal-contact-intro">
          <h3>لنبدأ من احتياج جامعتك.</h3>
          <p>اختر موضوعًا ليظهر في مسوّدة طلبك. ويمكنك إضافة احتياج جامعتك وتفاصيله.</p>
          <div className="terminal-contact-chips" aria-label="طرق بدء الحوار">
            {([{ text: 'جلسة تعريف بالمنصّة', value: 'جلسة تعريف', icon: Clock3 }, { text: 'عرض المنصّة', value: 'عرض المنصة', icon: ScanSearch }, { text: 'تجربة داخل الجامعة', value: 'تجربة تشغيلية في جامعتك', icon: Gauge }]).map(({ text, value, icon: Icon }) => (
              <button className="terminal-contact-chip" key={value} type="button" aria-pressed={topic === value} onClick={() => selectTopic(value)}>
                <Icon size={17} aria-hidden="true" />{text}
              </button>
            ))}
          </div>
          <a className="terminal-contact-about" data-terminal-underline href="/contact">القنوات المتاحة حاليًا <ArrowLeft size={15} aria-hidden="true" /></a>
        </div>
        <form className="terminal-card terminal-contact-form" data-terminal-arrival="panel" ref={form} aria-labelledby={`${uid}-draft`} aria-describedby={`${uid}-handoff`} onSubmit={openRegistration} onChange={invalidateCopyFeedback}>
          <h3 className="terminal-contact-draft" id={`${uid}-draft`}>مسوّدة طلب التواصل</h3>
          <div className="terminal-interactive-fields">
            <label className="terminal-interactive-field">
              <span id={`${uid}-name-label`}>الاسم الكامل</span>
              <input ref={nameInput} name="name" type="text" className="terminal-input" autoComplete="name" maxLength={120} required
                aria-labelledby={`${uid}-name-label`} aria-invalid={nameError || undefined} aria-describedby={nameError ? `${uid}-name-error` : undefined}
                onChange={() => setNameError(false)} />
              {nameError && <small id={`${uid}-name-error`} className="terminal-interactive-error" role="alert">أدخل اسمك الكامل؛ المسافات وحدها لا تكفي.</small>}
            </label>
            <label className="terminal-interactive-field"><span>الدور</span><select name="role" className="terminal-input" defaultValue=""><option value="">اختر دورك</option><option>طالب</option><option>مدرّس</option><option>إدارة الجامعة</option><option>أخرى</option></select></label>
            <label className="terminal-interactive-field"><span>الهاتف <small>اختياري</small></span><input name="phone" className="terminal-input" autoComplete="tel" type="tel" dir="ltr" maxLength={30} /></label>
            <label className="terminal-interactive-field"><span>البريد الجامعي</span><input name="email" className="terminal-input" autoComplete="email" type="email" dir="ltr" maxLength={254} required /></label>
            <label className="terminal-interactive-field terminal-field-wide"><span>الجامعة</span><input name="university" className="terminal-input" autoComplete="organization" type="text" maxLength={150} /></label>
            <label className="terminal-interactive-field terminal-field-wide"><span>كيف نساعدك؟</span><select name="topic" className="terminal-input" value={topic} onChange={event => setTopic(event.currentTarget.value)}><option value="">اختر نوع الطلب</option>{options.map(option => <option key={option}>{option}</option>)}</select></label>
            <label className="terminal-interactive-field terminal-field-wide"><span>ملاحظات <small>اختياري</small></span><textarea name="notes" className="terminal-input" rows={2} maxLength={600} /></label>
          </div>
          <p id={`${uid}-handoff`}>التسجيل هو قناة التواصل المتاحة حاليًا. ينتقل الاسم والبريد إلى نموذج التسجيل، ولا تُرسل بقية التفاصيل. يمكنك نسخها للاحتفاظ بها.</p>
          <div className="terminal-contact-actions">
            <button className="terminal-button terminal-action" data-terminal-fill="lime" type="submit">تابع إلى التسجيل <ArrowLeft size={18} aria-hidden="true" /></button>
            <button className="terminal-button terminal-contact-copy" type="button" onClick={() => void copyBrief()}><Clipboard size={17} aria-hidden="true" /> انسخ التفاصيل</button>
          </div>
          <p className="terminal-contact-copy-status" role="status">{copyState}</p>
        </form>
      </div>
    </div>
  </section>;
}
