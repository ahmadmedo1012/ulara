/**
 * TiersBand — grammar §2 (5) + plan §3 #13: «اختر باقتك» on the
 * reference's card-tiers ground. V5 (live ground map, 2026-12-08):
 * the live reference measures this section on the TAN satin
 * `#ad835d` (rgb(173,131,93)) — not on a night separator — so the
 * band sheds `andrew-band--dark`/`data-andrew-dark` and re-grounds
 * on the measured tan; the silk shader paints the satin bronze and
 * the cards take the reference's paper-face register (navy ink on
 * ivory, the olive selection kept).
 *
 * Three standing cards — طالب / باحث / مؤسسة (the map's own three) —
 * as one radio group: the selected card lifts and takes the olive
 * border, and ONE primary under the selector carries the funnel to
 * /auth/register (the 5-register contract lives in
 * tests/unit/landing-funnel.test.tsx; this band owns exactly one).
 * The features on each card are the documented platform surfaces —
 * no prices, nothing invented.
 *
 * The arithmetic (17-unit radius, the paper/ink ladder, the -6 lift)
 * lives in `styles/andrew/tiers.css`; this file owns content + state.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { initAndrewReveal } from './reveal';
import RivetedLabel from './Riveted';
import '../../../styles/andrew/tiers.css';

/* the silk backdrop rides the lazy chunk — three.js never lands in the entry */
const SilkCanvas = lazy(() => import('./SilkCanvas'));

type Tier = { num: string; name: string; lede: string; features: readonly string[] };

const TIERS: readonly Tier[] = [
  {
    num: '01',
    name: 'طالب',
    lede: 'البطاقة الرقمية تفتح القاعات والمختبرات، ونقاط الإتقان تُبنى من كل حضور وتسليم.',
    features: [
      'بطاقة الطالب الرقمية',
      'المهام والمحاضرات في شاشة واحدة',
      'نقاط الإتقان ومزايا الحرم',
      'المكتبة والمجتمع والمسابقات',
    ],
  },
  {
    num: '02',
    name: 'باحث',
    lede: 'أوراقك ومؤتمراتك وتبادلك الدولي تسير في ملفّ واحد موثّق حتى التخرّج.',
    features: [
      'الملفّ البحثي والأوراق',
      'المؤتمرات والنشر الموثّق',
      'التبادل والزيارات الدولية',
      'منح السفر من نقاط الإتقان',
    ],
  },
  {
    num: '03',
    name: 'مؤسسة',
    lede: 'مساحة عمل كاملة: البرامج والأشخاص والصلاحيات ومؤشّرات الجودة في مكان واحد.',
    features: [
      'مساحة عمل المؤسسة',
      'البرامج والمقرّرات والخطط',
      'أدوار وصلاحيات محدّدة',
      'تقارير ومؤشّرات للاعتماد الداخلي',
    ],
  },
] as const;

export default function TiersBand() {
  const rootRef = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState(0);

  useEffect(() => initAndrewReveal(rootRef.current), []);

  /* roving arrows for the radio group — RTL-aware: right moves toward
     the previous card, left toward the next one */
  const onArrow = (dir: 1 | -1) => {
    setSelected((s) => (s + dir + TIERS.length) % TIERS.length);
  };

  return (
    <section ref={rootRef} id="tiers" className="andrew-band andrew-band--tall andrew-tiers">
      {/* the silk: the tan satin the live reference measures here — bronze
          body with sapphire folds + dust motes (reduced motion: static gradient) */}
      <Suspense fallback={null}>
        <SilkCanvas />
      </Suspense>
      <div className="andrew-shell">
        <div className="andrew-tiers-head">
          <p className="andrew-eyebrow andrew-reveal">الباقات</p>
          <h2 className="andrew-h2 andrew-reveal" data-delay="1">
            اختر باقتك
          </h2>
          <p className="andrew-lede andrew-reveal" data-delay="2">
            ثلاثة مسارات تبدأ من نفس البطاقة — اختر ما يشبه دورك اليوم، والباقي يتوسّع مع ملفّك.
          </p>
        </div>

        <div
          className="andrew-tiers-grid"
          role="radiogroup"
          aria-label="اختيار الباقة"
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') onArrow(1);
            if (e.key === 'ArrowRight') onArrow(-1);
          }}
        >
          {TIERS.map((tier, i) => (
            <button
              key={tier.name}
              type="button"
              role="radio"
              aria-checked={i === selected ? 'true' : 'false'}
              tabIndex={i === selected ? 0 : -1}
              className="andrew-tier andrew-reveal"
              data-delay={String(i + 1)}
              onClick={() => setSelected(i)}
            >
              <span className="andrew-tier-num" aria-hidden="true">
                {tier.num}
              </span>
              <span className="andrew-tier-name">{tier.name}</span>
              <span className="andrew-tier-lede">{tier.lede}</span>
              <ul className="andrew-tier-list">
                {tier.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </button>
          ))}
        </div>

        <div className="andrew-tiers-cta andrew-reveal">
          {/* the reference's closing pill register: paper face, ink text
              («JOIN THE LINE» is a white pill on the tan, not ink) */}
          <Link to={ROUTES.authRegister} className="andrew-pill andrew-pill--paper">
            <RivetedLabel label="ابدأ بهذه الباقة" />
          </Link>
          <p className="andrew-tiers-fine">
            تُثبَّت الباقة عند إنشاء الحساب، ويمكن تغييرها من ملفّك في أي وقت — لديك حساب؟{' '}
            <Link to={ROUTES.auth}>سجّل دخولك</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
