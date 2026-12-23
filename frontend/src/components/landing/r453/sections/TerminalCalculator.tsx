import { useId, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowDown, ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { TerminalAnimatedNumber } from '../motion';
import { estimateFields, estimateSavings, initialEstimateDraft, intensityLabels, latinDigits, parseEstimateField } from './terminalEstimate';
import './terminal-interactive.css';

const categoryLabels = ['إدارة الحضور', 'إدخال الدرجات', 'الجداول والتنسيق'];

export default function TerminalCalculator() {
  const uid = useId();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initialEstimateDraft);
  const [intensity, setIntensity] = useState(2);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const result = estimateSavings(draft, intensity);

  function continueToRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    if (result) navigate(ROUTES.authRegister, { state: { terminalRegistration: { email } } });
  }

  return <section id="calculator" className="terminal-interactive terminal-calculator" dir="rtl" aria-labelledby={`${uid}-title`}>
    <div className="terminal-shell">
      <header className="terminal-interactive-heading terminal-calculator-heading" data-terminal-arrival="rule">
        <div className="terminal-interactive-index"><span aria-hidden="true">S04</span> حاسبة الأثر</div>
        <h2 id={`${uid}-title`} data-terminal-reveal="dark">قدّر وقت المتابعة في فصل دراسي.</h2>
        <p className="terminal-estimate-context">سيناريو توضيحي، لا وعد بالتوفير. يبدأ الحساب من نسبة مفترضة بين <bdi>16%–48%</bdi> حسب مستوى العبء.</p>
      </header>
      <div className="terminal-grid terminal-calculator-grid">
        <div className="terminal-calculator-controls">
          <h3><SlidersHorizontal size={22} aria-hidden="true" /> أدخل بيانات فصلٍ دراسي</h3>
          <a className="terminal-estimate-glance" href="#calculator-result">
            <span>التقدير حسب المدخلات</span>
            <strong>{result ? <><bdi>{latinDigits.format(result.saved)}</bdi> ساعة</> : 'البيانات غير مكتملة'}</strong>
            <ArrowDown size={17} aria-hidden="true" />
          </a>
          <div className="terminal-interactive-fields">
            {estimateFields.map(field => {
              const error = touched.has(field.key) && parseEstimateField(field, draft[field.key]) === null;
              const id = `${uid}-${field.key}`;
              return <label className="terminal-interactive-field" key={field.key} htmlFor={id}>
                <span id={`${id}-label`}>{field.label}</span>
                <input id={id} aria-labelledby={`${id}-label`} className="terminal-input" dir="ltr" type="text" inputMode={'decimal' in field ? 'decimal' : 'numeric'}
                  maxLength={12} value={draft[field.key]} aria-invalid={error || undefined} aria-describedby={error ? `${id}-error` : undefined}
                  onBlur={() => setTouched(prior => new Set([...prior, field.key]))}
                  onChange={event => { const value = event.currentTarget.value; setDraft(prior => ({ ...prior, [field.key]: value })); }} />
                {error && <small id={`${id}-error`} className="terminal-interactive-error">أدخل قيمة من <bdi>{latinDigits.format(field.min)}</bdi> إلى <bdi>{latinDigits.format(field.max)}</bdi>.</small>}
              </label>;
            })}
            <label className="terminal-interactive-field terminal-range-field" htmlFor={`${uid}-intensity`}>
              <span><span id={`${uid}-intensity-label`}>مستوى العبء الإداري</span> <b>{intensityLabels[intensity]}</b></span>
              <input id={`${uid}-intensity`} aria-labelledby={`${uid}-intensity-label`} type="range" min="0" max="4" step="1" value={intensity} aria-valuetext={intensityLabels[intensity]}
                onChange={event => setIntensity(event.currentTarget.valueAsNumber)} />
              <span className="terminal-range-ends" aria-hidden="true"><span>محدود</span><span>مرتفع جدًا</span></span>
            </label>
          </div>
          <details className="terminal-estimate-method">
            <summary>كيف حُسب هذا التقدير؟</summary>
            <p>ساعات العمل في الفصل = عدد المقررات × ساعات المتابعة الأسبوعية لكل مقرر × أسابيع الفصل. نسبة التوفير المفترضة تبدأ من <bdi>16%–48%</bdi> حسب المستوى المختار، وتزيد حتى <bdi>7</bdi> نقاط حسب الطلاب لكل مقرر وحتى <bdi>5</bdi> نقاط حسب المقررات لكل مدرس. يتوزع الناتج على الحضور والدرجات والتنسيق وفق هذه الأحمال، مع تقريب الساعات إلى أقرب عدد صحيح. هذا نموذج توضيحي، لا وعد بنتيجة فعلية.</p>
          </details>
        </div>
        <div className="terminal-card terminal-estimate-card" id="calculator-result" tabIndex={-1}>
          <svg className="terminal-estimate-diagram" width="490" height="375" viewBox="0 0 490 375" aria-hidden="true">
            <path d="M0 66H126l48 48h135l29-29h152M0 226h156l46-46h66l35 35h187M0 339h76l58-58h137l33 33h186" fill="none" stroke="currentColor" />
            <circle cx="126" cy="66" r="4" fill="none" stroke="currentColor" /><circle cx="268" cy="180" r="4" fill="none" stroke="currentColor" />
            <circle cx="271" cy="281" r="4" fill="none" stroke="currentColor" />
          </svg>
          {result ? <>
            <div className="terminal-estimate-output-label"><span aria-hidden="true">+</span> نتيجة تقديرية لفصل واحد</div>
            <h3>ساعات يمكن توفيرها في الفصل</h3>
            <div className="terminal-estimate-total"><span className="terminal-estimate-number" dir="ltr"><TerminalAnimatedNumber value={result.saved} /></span><span>ساعة</span></div>
            <p className="terminal-estimate-rate">نسبة التوفير المقدّرة <strong><bdi dir="ltr">{result.percentage}%</bdi></strong></p>
            <dl className="terminal-estimate-breakdown">
              {categoryLabels.map((label, index) => {
                const hours = result.breakdown[index] ?? 0;
                return <div key={label} style={{ '--estimate-share': result.saved ? hours / result.saved : 0 } as CSSProperties}>
                  <dt>{label}</dt><dd><bdi dir="ltr">{latinDigits.format(hours)}</bdi> ساعة</dd>
                </div>;
              })}
            </dl>
          </> : <p className="terminal-estimate-invalid" role="status">أكمل الحقول بأرقام ضمن النطاق لعرض تقدير الفصل.</p>}
          <form className="terminal-estimate-email" aria-describedby={`${uid}-email-note`} onSubmit={continueToRegistration}>
            <label className="terminal-interactive-field"><span>البريد الجامعي لمتابعة تقديرك</span><input className="terminal-input" name="email" type="email" autoComplete="email" placeholder="name@university.edu" dir="ltr" required maxLength={254} /></label>
            <button className="terminal-button terminal-action" data-terminal-fill="lime" type="submit" disabled={!result}>تابع إلى التسجيل <ArrowLeft size={17} aria-hidden="true" /></button>
            <small id={`${uid}-email-note`}>ننقل البريد إلى نموذج التسجيل فقط؛ لا نرسل تقديرًا تلقائيًا.</small>
          </form>
        </div>
      </div>
    </div>
  </section>;
}
