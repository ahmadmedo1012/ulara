/**
 * Principles — the credibility band.
 *
 * No invented numbers, no fake logos, no testimonials: only real
 * product properties, each verifiable in the product itself (Arabic
 * RTL first, self-hosted privacy, calm honest copy, AA themes).
 */
import { PostArt } from '../worldArt';
import '../../../../styles/landing/landing-trust.css';
import '../../../../styles/landing/stage2-artdir.css';
import '../../../../styles/landing/landing-rhythm-r422.css';
/* r424 L2 — composed principles poster + per-principle shape seats. */
import '../../../../styles/landing/landing-principles-r424.css';
import { useEffect, useRef } from 'react';
import { gsap, stageMatchMedia } from '../../../../lib/motion/stage';

const PRINCIPLES = [
  {
    title: 'العربية أولًا، لا ترجمةً لاحقة',
    body: 'كل شاشة صُمّمت من اليمين إلى اليسار أصلًا: تخطيط عربي، خطوط عربية، وأرقام عربية في كل الأماكن.',
  },
  {
    title: 'خصوصيتك داخل أسوار جامعتك',
    body: 'أُلارا نظام مستقل يستضيفه مالك المؤسسة بنفسه. بيانات الطلاب لا تُرسل إلى خدمات إعلانية ولا إلى طرفٍ ثالث.',
  },
  {
    title: 'هادئة بلا ضجيج',
    body: 'لا شارات صراخ ولا إشعارات تتراكم: التنبيه يصل حين يهمّ، والواجهة تصمت حين لا يوجد جديد.',
  },
  {
    title: 'مظهرٌ واحد في النهار والليل',
    body: 'نظام ألوانٍ واحد متّسق في الوضعين الفاتح والداكن، بتباينٍ يحقّق معيار AA في كل النصوص.',
  },
] as const;

export default function Principles() {
  const sectionRef = useRef<HTMLElement>(null);
  const artRef = useRef<HTMLDivElement>(null);

  /* r424 L2 — slow poster parallax: the composition drifts against
     the word as the band crosses the viewport (depth without noise).
     Reduced motion keeps the static composed poster. */
  useEffect(() => {
    const section = sectionRef.current;
    const art = artRef.current;
    if (!section || !art) return undefined;
    const svg = art.querySelector<SVGElement>('.w2-post-art');
    const word = art.querySelector<HTMLElement>('.w2-principles-word');
    if (!svg) return undefined;
    return stageMatchMedia(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6,
        },
      });
      tl.to(svg, { y: -34, ease: 'none' }, 0);
      if (word) tl.to(word, { y: 22, ease: 'none' }, 0);
      return undefined;
    });
  }, []);

  return (
    <section className="w2-principles" aria-labelledby="w2-principles-title" ref={sectionRef}>
      <div className="w2-principles-art" aria-hidden="true" data-w2-reveal ref={artRef}>
        <span className="w2-principles-word">أُلارا<i>.</i></span>
        <PostArt />
      </div>
      <div className="w2-principles-copy" data-w2-reveal data-w2-delay="1">
        <h2 className="w2-section-title" id="w2-principles-title">مبادئ لا نتخلى عنها</h2>
        <p className="w2-section-lede">
          وعودنا موثّقة في صفحات حقيقية، اطّلع عليها بنفسك.
        </p>
        <ul className="w2-principles-list">
          {PRINCIPLES.map((p) => (
            <li key={p.title}>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
