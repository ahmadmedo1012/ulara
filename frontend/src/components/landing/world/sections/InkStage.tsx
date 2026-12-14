/**
 * InkStage — r420 P3: the dark chapter. Between the journey and the
 * institutions band, a full-bleed ink "stage" where the three roles
 * step into amber light one line at a time (scrubbed activations,
 * clip-path wipe-in). Copy is the hero lede's own facts — the student
 * follows their lesson, the teacher grades and follows, the admin
 * follows the term's numbers; no invented figures, no doors (the
 * funnel's one-primary-per-viewport contract stays intact).
 * Reduced-motion: the finished still chapter, every line lit.
 */
import { useRef } from 'react';
import { gsap, stageEase, stageReducedMotion, useGSAP } from '../../../../lib/motion/stage';
import '../../../../styles/landing/landing-stage-chapters.css';
import '../../../../styles/landing/landing-rhythm-r422.css';

const LINES = [
  { idx: '01', role: 'الطالب', line: 'يتابع درسه', body: 'المقررات والواجبات والاختبارات تجتمع في مسار إتقانٍ لكل مقرر، مع تنبيهٍ هادئ قبل كل استحقاق.' },
  { idx: '02', role: 'الأستاذ', line: 'يصحّح ويتابع طلابه', body: 'التسليمات والدرجات في طابورٍ واحد، من الاختبار القصير إلى نتيجة الفصل.' },
  { idx: '03', role: 'الإدارة', line: 'تتابع أرقام فصلها', body: 'تقارير الحضور والأداء وجودة الاختبارات تُبنى من بيانات المنصّة نفسها، بصلاحياتٍ دقيقة لكل دور.' },
] as const;

export default function InkStage() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!root.current || stageReducedMotion()) return;
      const q = gsap.utils.selector(root.current);
      const tl = gsap.timeline({
        ease: stageEase('out'),
        scrollTrigger: {
          trigger: root.current,
          start: 'top 88%',
          end: 'bottom 45%',
          scrub: 0.6,
        },
      });
      tl.fromTo(root.current,
        { clipPath: 'inset(0% 0% 100% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.35 }, 0)
        .fromTo(q('[data-ink-glow]'),
          { yPercent: -14, opacity: 0.25 },
          { yPercent: 10, opacity: 0.7, duration: 1 }, 0)
        .fromTo(q('[data-ink-line]'),
          /* r427: the scrub floor rises 0.22 → 0.75 — a reader who pauses
             mid-chapter reads the role lines half-lit, and LH's
             color-contrast audit read the amber idx blend at 1.44:1
             (6 nodes) then 2.83:1 at the 0.55 floor. At 0.75 the idx
             blend measures 4.72:1 (large-text AA 3:1, body AA 4.5:1) at
             EVERY scroll position; the lit end state is untouched and
             the travel tightens 34px → 18px to keep the beat. */
          { opacity: 0.75, y: 18 },
          { opacity: 1, y: 0, duration: 0.5, stagger: 0.22 }, 0.15);
    },
    { scope: root },
  );

  return (
    <section className="w2-inkstage" id="stage" aria-labelledby="w2-inkstage-title" ref={root}>
      <div className="ink-glow" data-ink-glow aria-hidden="true" />
      <div className="ink-inner">
        <p className="ink-eyebrow">المسرح</p>
        <h2 className="ink-title" id="w2-inkstage-title">كلّ الأدوار، على مسرحٍ واحد</h2>
        <p className="ink-lede">
          المقررات والجداول والاختبارات والنتائج لجامعتك، في حساب واحد.
        </p>
        <div className="ink-lines">
          {LINES.map((l) => (
            <div className="ink-line" data-ink-line key={l.idx}>
              {/* r422 intends these as the decorative voice («aria-hidden
                  decorative voice, the role text stays the reading copy»
                  — the r422 rhythm note); the attribute now rides the
                  span so the a11y tree keeps only the reading copy. */}
              <span className="ink-idx" dir="ltr" aria-hidden="true">{l.idx}</span>
              <div className="ink-line-body">
                <h3 className="ink-role">
                  {l.role} <span className="ink-line-claim">{l.line}</span>
                </h3>
                <p className="ink-line-text">{l.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
