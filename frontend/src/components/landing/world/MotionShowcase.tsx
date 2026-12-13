/**
 * MotionShowcase — the brand page's LIVE motion-and-spring exhibit.
 *
 * The three contract springs race across a hairline track (real WAAPI
 * via the contract engine — same physics the product feels), the
 * ambient band breathes and drifts, and a primary CTA demonstrates
 * the magnetic pull (fine pointers only). Reduced motion: springs
 * jump to the end state (the contract engine handles it) and the
 * ambient shapes hold their rest pose. Nothing here is decorative
 * noise — every sample is labelled with the token it demonstrates.
 */
import { useCallback, useEffect, useRef } from 'react';
import { pointerLife, revealOnce, springTo, type SpringName } from '../../../lib/life/life';
import { useLifeGate } from './life/hooks';
/* r420 A7 (lazy-chunk audit) — the exhibit's seats (.w2-motion-*
   stage/row/spec/pill/blob) live in landing/life.css, which loads
   via the lazy landing chunk (and, since A6, via AppFlowDemo —
   neither mounts on a DIRECT /__brand load). Bare, the spec rows
   glued into their labels and the stage art collapsed to 0×0
   (measured). The sheet rides the component; Vite dedupes it
   where the landing already carries it. */
import '../../../styles/landing/life.css';

const SPRINGS: ReadonlyArray<{ id: SpringName; label: string; note: string }> = [
  { id: 'gentle', label: 'ناعم', note: 'gentle · 570ms · بلا تجاوز — الدخول والاستقرار' },
  { id: 'snappy', label: 'حاسم', note: 'snappy · 375ms · تجاوز 2.3% — الضوابط والقوائم' },
  { id: 'lively', label: 'حيوي', note: 'lively · 600ms · تجاوز 12.7% — لحظات الوصول النادرة' },
];

export default function MotionShowcase() {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const gateRef = useLifeGate<HTMLDivElement>(0.4);
  const magnetRef = useRef<HTMLButtonElement>(null);
  const ranRef = useRef(false);

  const run = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const pills = Array.from(track.querySelectorAll<HTMLElement>('[data-spring-pill]'));
    if (!pills.length) return;
    const trackW = track.getBoundingClientRect().width;
    const travel = -(trackW - pills[0]!.getBoundingClientRect().width - 8);
    pills.forEach((pill, i) => {
      void springTo(pill, [{ transform: 'translateX(0)' }, { transform: `translateX(${travel}px)` }], pills[i]!.dataset.springPill as SpringName, { delay: i * 90 });
    });
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    /* auto-run once when the exhibit first enters view */
    const dispose = revealOnce([root], () => {
      if (ranRef.current) return;
      ranRef.current = true;
      /* wait a beat so the reveal itself has settled */
      window.setTimeout(run, 420);
    });
    return dispose;
  }, [run]);

  useEffect(() => {
    const btn = magnetRef.current;
    if (!btn) return undefined;
    return pointerLife(btn, 'magnet');
  }, []);

  return (
    <section className="r323b-sec w2-motion" aria-labelledby="w2-motion-title" ref={rootRef}>
      <h2 id="w2-motion-title">حركة النظام — نوابض حقيقية</h2>
      <p className="w2-motion-lede">
        ثلاثة نوابض فيزيائية تحكم كل حركة في أُلارا (Web والتطبيق معاً) — هذه عيّنات حيّة تجري أمامك
        بمحرّك العقد نفسه، بلا أي منحنيات مصنوعة على عجل.
      </p>
      <div className="w2-motion-stage" ref={gateRef}>
        <div className="w2-motion-track" ref={trackRef}>
          {SPRINGS.map((s) => (
            <div className="w2-motion-row" key={s.id}>
              <span className="w2-motion-pill" data-spring-pill={s.id}>{s.label}</span>
              <code dir="ltr">{s.note}</code>
            </div>
          ))}
        </div>
        <div className="w2-motion-actions">
          <button type="button" className="w2-btn w2-btn--primary" onClick={run}>
            أعد العرض
          </button>
          <button type="button" className="w2-btn w2-btn--accent" ref={magnetRef}>
            جرّب الجذب المغناطيسي
          </button>
        </div>
        <div className="w2-motion-ambient" aria-hidden="true">
          <span className="w2-motion-blob" data-life="breathe" />
          <span className="w2-motion-arc" data-life="drift" />
        </div>
        <p className="w2-motion-spec">
          الحلقة المحيطة هنا ساكنة: <code dir="ltr">--life-ambient-breathe (9s)</code> و
          <code dir="ltr">--life-ambient-drift (14s)</code> نطاق متحرك محفوظ للهيرو ولوحة الدخول
          فقط — حماية لميزانية الحركة المحيطة (حلقتان لكل شاشة).
        </p>
      </div>
    </section>
  );
}
