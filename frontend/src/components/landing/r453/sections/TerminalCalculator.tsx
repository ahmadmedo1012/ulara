import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowDown, ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { TerminalAnimatedNumber } from '../motion';
import { estimateFields, estimatePresets, estimateSavings, estimateScenarios, initialEstimateDraft, latinDigits, parseEstimateField, type EstimateDraft } from './terminalEstimate';
import './terminal-interactive.css';

const groups = [
  { key: 'size', label: 'حجم الفصل' },
  { key: 'time', label: 'وقتكم اليدوي اليوم' },
] as const;
const hours = (value: number) => <bdi dir="ltr">{latinDigits.format(value)}</bdi>;

/** Unpins the estimate bar while pinning it would cover the focused control (WCAG 2.4.11). */
function keepFocusClear(controls: HTMLElement, glance: HTMLElement) {
  const check = () => {
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement) || focused === glance || !controls.contains(focused)) return;
    // The whole label: a radio is tapped as one, and a field's error sits under its input.
    const box = (focused.closest<HTMLElement>('label') ?? focused).getBoundingClientRect();
    // The pinned offset is .75rem. Reading it from the bar gives nothing while it is unpinned,
    // and a different answer in each state makes the bar flip on every scroll.
    const bottom = window.innerHeight - 0.75 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const covered = box.bottom > bottom - glance.getBoundingClientRect().height && box.top < bottom;
    controls.toggleAttribute('data-covered', covered);
  };
  const options = { capture: true, passive: true };
  // Typing can add the error line; wait for it to render.
  const typed = () => requestAnimationFrame(check);
  controls.addEventListener('input', typed);
  controls.addEventListener('focusin', check);
  window.addEventListener('scroll', check, options);
  window.addEventListener('resize', check, options);
  return () => {
    controls.removeEventListener('input', typed);
    controls.removeEventListener('focusin', check);
    window.removeEventListener('scroll', check, options);
    window.removeEventListener('resize', check, options);
  };
}

export default function TerminalCalculator() {
  const uid = useId();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initialEstimateDraft);
  const [scenario, setScenario] = useState(1);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const result = estimateSavings(draft, scenario);
  const controls = useRef<HTMLDivElement>(null);
  const glance = useRef<HTMLAnchorElement>(null);

  useEffect(() => keepFocusClear(controls.current!, glance.current!), []);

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
        <p className="terminal-estimate-context">سيناريو توضيحي، لا وعد بالتوفير. الساعات اليدوية من أرقامكم، ونسبة التوفير لكل مهمة افتراض ظاهر أمامكم.</p>
      </header>
      <div className="terminal-grid terminal-calculator-grid">
        <div className="terminal-calculator-controls" ref={controls}>
          <h3><SlidersHorizontal size={22} aria-hidden="true" /> أدخل بيانات فصلٍ دراسي</h3>
          <div className="terminal-estimate-presets" role="group" aria-label="أمثلة جاهزة للحجم">
            {estimatePresets.map(preset => <button key={preset.label} type="button"
              aria-pressed={Object.entries(preset.size).every(([key, value]) => draft[key as keyof EstimateDraft] === value)}
              onClick={() => setDraft(prior => ({ ...prior, ...preset.size }))}>{preset.label}</button>)}
          </div>
          {groups.map(group => <fieldset className="terminal-estimate-group" key={group.key}>
            <legend>{group.label}</legend>
            <div className="terminal-interactive-fields">
              {estimateFields.filter(field => field.group === group.key).map(field => {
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
            </div>
          </fieldset>)}
          <fieldset className="terminal-estimate-group terminal-estimate-scenarios">
            <legend>افتراض التوفير</legend>
            {estimateScenarios.map((item, index) => <label key={item.label}>
              <input type="radio" name={`${uid}-scenario`} checked={scenario === index} onChange={() => setScenario(index)} />
              <span>{item.label}</span>
            </label>)}
          </fieldset>
          <details className="terminal-estimate-method">
            <summary>كيف حُسب هذا التقدير؟</summary>
            <p>الحضور = الشُّعب × المحاضرات أسبوعيًا × دقائق الحضور × أسابيع الفصل. الدرجات = الشُّعب × الطلاب في الشُّعبة × التقييمات × دقائق الرصد. التنسيق = الشُّعب × دقائق التنسيق أسبوعيًا × أسابيع الفصل. ثم نطرح من كل مهمة نسبة مفترضة حسب السيناريو: الحضور <bdi dir="rtl">40% / 55% / 70%</bdi>، الدرجات <bdi dir="rtl">25% / 40% / 55%</bdi>، التنسيق <bdi dir="rtl">15% / 30% / 45%</bdi>. هذه النسب غير مقيسة، وتُقرّب الساعات إلى أقرب عدد صحيح.</p>
          </details>
          <a ref={glance} className="terminal-estimate-glance" href="#calculator-result">
            <span>التقدير حسب المدخلات</span>
            <strong>{result ? <>{hours(result.saved)} ساعة</> : 'البيانات غير مكتملة'}</strong>
            <ArrowDown size={17} aria-hidden="true" />
          </a>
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
            <p className="terminal-estimate-rate">من {hours(result.baseline)} ساعة يدوية إلى {hours(result.after)} <strong><bdi dir="ltr">−{result.percentage}%</bdi></strong></p>
            <p className="terminal-estimate-teacher">للمدرّس الواحد أسبوعيًا: {hours(result.teacherBefore)} دقيقة تصبح {hours(result.teacherAfter)} دقيقة</p>
            <dl className="terminal-estimate-breakdown">
              {result.tasks.map(task => <div key={task.key} style={{ '--estimate-share': result.baseline ? task.after / result.baseline : 0, '--estimate-before': result.baseline ? task.before / result.baseline : 0 } as CSSProperties}>
                <dt>{task.label} <bdi dir="ltr">−{task.rate}%</bdi></dt><dd>{hours(task.before)} ← {hours(task.after)} ساعة</dd>
              </div>)}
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
