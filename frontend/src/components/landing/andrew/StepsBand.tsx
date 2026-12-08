/**
 * StepsBand — grammar §2 (7): the pinned scene where 01..07 change in
 * the same place (plan §3 #11: «سبع خطوات من التسجيل إلى التخرّج»).
 *
 * Geometry (plan §6): a `7 × 100svh` track with one sticky 100svh
 * scene; the progress is derived from `scrollY` inside one
 * `requestAnimationFrame` walk — no perframe React state except the
 * step index itself, which changes seven times across the whole band.
 * A single element carries `will-change`. With
 * `prefers-reduced-motion` the JS walk never starts and CSS unfurls
 * all seven steps as a plain column (no pinning, no motion).
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { initAndrewReveal } from './reveal';
import '../../../styles/andrew/steps.css';

const STEP_COUNT = 7;

const STEPS = [
  { title: 'أنشئ حسابك', body: 'سجّل ببريدك الجامعي واختر حسابك: طالبًا، أو عضو هيئة تعليمية، أو منسّق كلية.' },
  { title: 'أكمل ملفّك الأكاديمي', body: 'كلّيتك وتخصّصك وخطة دراستك — تُدخل مرّة واحدة وتبقى محدّثة مع كل فصل.' },
  { title: 'اربط جامعتك', body: 'ينتسب ملفّك إلى جامعتك عبر منسّقها، وينفتح لك مساره الرسمي.' },
  { title: 'فعّل بطاقتك الرقمية', body: 'طالب بطاقة واحدة تفتح القاعات والمختبرات ومزايا الحرم — وترافقك حتى التخرّج.' },
  { title: 'تابع مسارك اليومي', body: 'محاضراتك وتسليماتك ومواعيدك في شاشة واحدة تتحدّث لحظة بلحظة.' },
  { title: 'اكسب نقاط الإتقان', body: 'كل حضور وتسليم ومسابقة تُحتسب نقاطًا تصنع مزاياك وفرصك داخل الحرم.' },
  { title: 'تخرّج بمسار موثّق', body: 'سجلّك الدائم يخرج معك نحو وظيفتك أو دراستك العليا — مسار كامل، موثّق الالتزام.' },
] as const;

const pad = (n: number): string => String(n).padStart(2, '0');

export default function StepsBand() {
  const trackRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  /* the scroll walk: one rAF while scrolling, nothing per frame except
     the `--st` custom property and the step index */
  useEffect(() => {
    const track = trackRef.current;
    const scene = sceneRef.current;
    if (!track || !scene) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let raf = 0;
    const read = () => {
      raf = 0;
      const rect = track.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      if (total <= 0) return;
      const p = Math.min(1, Math.max(0, -rect.top / total));
      scene.style.setProperty('--st', p.toFixed(4));
      const i = Math.min(STEP_COUNT - 1, Math.floor(p * STEP_COUNT));
      setActive(i);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  /* the head still reveals like every other band */
  useEffect(() => initAndrewReveal(stepsRef.current), []);

  return (
    <section ref={stepsRef} id="steps" className="andrew-steps" aria-label="مراحل الانضمام إلى أُلارا">
      <div className="andrew-steps-track" ref={trackRef}>
        <div className="andrew-steps-scene" ref={sceneRef}>
          <div className="andrew-steps-shell">
            <div className="andrew-steps-head">
              <p className="andrew-eyebrow andrew-reveal">مراحل الانضمام</p>
              <p className="andrew-steps-count andrew-reveal" data-delay="1" aria-hidden="true">
                من التسجيل إلى التخرّج
              </p>
            </div>

            <div className="andrew-steps-stage">
              {STEPS.map((step, i) => (
                <article
                  key={step.title}
                  className="andrew-steps-step"
                  data-active={i === active ? 'true' : 'false'}
                  aria-hidden={i !== active}
                >
                  <b className="andrew-steps-num" aria-hidden="true">
                    {pad(i + 1)}
                  </b>
                  <div className="andrew-steps-text">
                    <h3 className="andrew-steps-title">{step.title}</h3>
                    <p className="andrew-steps-body">{step.body}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="andrew-steps-progress" aria-hidden="true">
              {STEPS.map((step, i) => (
                <i key={step.title} data-done={i <= active ? 'true' : 'false'} />
              ))}
            </div>

            {/* the pinned scene's one register door (funnel contract #3) */}
            <div className="andrew-steps-actions">
              <Link to={ROUTES.authRegister} className="andrew-pill andrew-steps-cta">
                ابدأ الآن
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
