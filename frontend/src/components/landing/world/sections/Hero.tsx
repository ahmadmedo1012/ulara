/**
 * Hero — r420 P2 «the poster stage». Replaces the r404 illustrated-sky
 * clip-art (pastel blobs, dashed orbit, confetti cards) with an
 * art-directed first viewport:
 *
 * · a living MeshGradient ground in the world palette (static poster
 *   twin for reduced-motion / no-WebGL — see HeroGround);
 * · the monumental Arabic headline at poster scale, revealed WORD by
 *   WORD with a masked rise (GSAP SplitText — words only, Arabic
 *   joining never breaks; the h1 keeps its unsplit accessible name
 *   and the no-JS render keeps the CSS word-settle);
 * · the product as product: ONE layered window showing a real
 *   ULARA dashboard slice (lecture today, progress, schedule, the
 *   arrived grade), tilted by the pointer on fine pointers and
 *   drifting on scroll, with the notification chip and the
 *   interactive mastery path riding its edges as depth layers;
 * · a ≤1.1s brand entrance, played once per session (skippable via
 *   sessionStorage 'ulara-intro-skip'), opacity-only under RM.
 *
 * Contracts kept (r404/public + r405 W1 + funnel tests): 1× register +
 * 1× login door in the hero, h1#w2-hero-title with aria-label, the
 * lede copy, the labelled fixture stats strip, the interactive
 * MasteryPath control (native range, keyboard + AT free).
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { usePointerLife } from '../../../../lib/life/useLife';
import { countTo, reducedMotion } from '../../../../lib/life/life';
import { arDigits } from '../preview/preview-data';
import { splitWords } from '../life/hooks';
import {
  gsap, splitStageWords, stageEase, stageFinePointer, useGSAP,
} from '../../../../lib/motion/stage';
import HeroGround from './HeroGround';
import MasteryPath from './MasteryPath';
import '../../../../styles/landing/landing-hero-base.css';
import '../../../../styles/landing/landing-hero-updates.css';
import '../../../../styles/landing/stage2-artdir.css';
import '../../../../styles/landing/landing-hero-r420.css';
import '../../../../styles/landing/landing-hero-stage.css';

/* countTo streams raw floats into the formatter; round per frame so the
   strip never flashes long decimals (Arabic-Indic digits, tabular). */
const arCount = (n: number) => arDigits(Math.round(n));

const TITLE_LINES = ['جامعتك كلّها', 'في حسابٍ واحد.'] as const;
const STATS = [
  { to: 1042, label: 'طالبًا' },
  { to: 137, label: 'مدرّسًا' },
  { to: 342, label: 'مقررًا' },
] as const;
const INTRO_KEY = 'ulara-intro-skip';

export default function Hero() {
  const magnet = usePointerLife<HTMLAnchorElement>('magnet');
  const root = useRef<HTMLElement>(null);
  const numRefs = useRef<(HTMLSpanElement | null)[]>([]);

  /* count-up: the final truthful value paints immediately (honest LCP),
     then springs from zero once on mount. RM: countTo snaps to final. */
  useEffect(() => {
    if (reducedMotion()) return;
    STATS.forEach((s, i) => {
      const el = numRefs.current[i];
      if (el) countTo(el, s.to, arCount, { duration: 1300 });
    });
  }, []);

  useGSAP(
    () => {
      const hero = root.current;
      if (!hero || reducedMotion()) return;
      let skipped = false;
      try { skipped = window.sessionStorage.getItem(INTRO_KEY) === '1'; } catch { /* private mode */ }
      const fine = stageFinePointer();
      const q = gsap.utils.selector(hero);

      /* ── scroll drift: window and chip layer ride at different
         rates while the hero leaves (scrub; no pin — the pin lives
         in the P3 chapters). ── */
      gsap.to(q('.r4-stage-wrap'), {
        y: -28, ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
      });
      gsap.to(q('.r4-cards'), {
        y: -56, ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
      });

      const cleanups: Array<() => void> = [];

      /* ── pointer tilt on the product window (fine pointers only) ── */
      if (fine) {
        const win = q('.r4-window')[0];
        if (win) {
          gsap.set(win, { transformPerspective: 1100 });
          const rx = gsap.quickTo(win, 'rotationX', { duration: 0.6, ease: stageEase('out') });
          const ry = gsap.quickTo(win, 'rotationY', { duration: 0.6, ease: stageEase('out') });
          const onMove = (e: PointerEvent) => {
            const r = win.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - 0.5;
            const py = (e.clientY - r.top) / r.height - 0.5;
            ry(px * 7); rx(-py * 6);
          };
          const onLeave = () => { rx(0); ry(0); };
          hero.addEventListener('pointermove', onMove);
          hero.addEventListener('pointerleave', onLeave);
          cleanups.push(() => {
            hero.removeEventListener('pointermove', onMove);
            hero.removeEventListener('pointerleave', onLeave);
          });
        }
      }
      if (skipped) return () => cleanups.forEach((fn) => fn());

      /* ── the entrance: masked word rise → window settles → chips
         land. ~1.1s total, once per session. ── */
      const splits: Array<ReturnType<typeof splitStageWords>> = [];
      q('.w2-hero-line').forEach((line) => splits.push(splitStageWords(line as Element)));
      const words = splits.flatMap((s) => s.words);
      gsap.set(words, { yPercent: 120 });
      gsap.set(q('.r4-window'), { y: 56, opacity: 0 });
      gsap.set(q('.r4-card'), { opacity: 0 });
      /* r427 D2 — the LEDE never rides the fade group: LH's production
         runs measured the lede as the LCP element and its fade seat
         (opacity 0 until tl 0.35s) delayed the value proposition's first
         paint to 3.4s median under the mobile throttle (budget 3.0s).
         The lede now paints with the first frame (readable instantly —
         the scan-ability doctrine), while the display headline keeps
         the masked word rise and the eyebrow/actions keep the cascade. */
      gsap.set(q('.r4-eyebrow-row, .w2-hero-actions'), { opacity: 0, y: 18 });

      const tl = gsap.timeline({
        defaults: { ease: stageEase('out') },
        onComplete: () => {
          try { window.sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* private mode */ }
        },
      });
      /* r427: the title's word rung tightens 0.95s→0.7s (the DESIGN.md
         top rung) and the stagger 0.07→0.05 — the h1 is the LCP element;
         under LH's mobile CPU throttle its last word was landing ~3.3s
         (budget 3.0s). Same choreography, faster settle; the eased end
         states are identical. */
      tl.to(words, { yPercent: 0, duration: 0.7, stagger: 0.05 }, 0.05)
        .to(q('.r4-eyebrow-row, .w2-hero-actions'), { opacity: 1, y: 0, duration: 0.6, stagger: 0.08 }, 0.35)
        .to(q('.r4-window'), { y: 0, opacity: 1, duration: 0.7 }, 0.45)
        .to(q('.r4-card'), { opacity: 1, duration: 0.5, stagger: 0.1 }, 0.7);

      return () => { cleanups.forEach((fn) => fn()); splits.forEach((s) => s.revert()); };
    },
    { scope: root },
  );

  return (
    <section className="w2-hero r4-hero r420-hero" id="top" aria-labelledby="w2-hero-title" ref={root}>
      <HeroGround />

      <div className="w2-hero-inner r420-inner">
        <div className="w2-hero-copy r420-copy">
          <p className="w2-eyebrow r4-eyebrow-row">
            <span className="w2-eyebrow-dot" aria-hidden="true" />
            للجامعات ومؤسسات التعليم العالي
          </p>
          <h1 className="w2-hero-title" id="w2-hero-title" aria-label={TITLE_LINES.join(' ')}>
            {TITLE_LINES.map((line, li) => (
              <span className="r4-line-wrap" key={line} data-line={li}>
                <span className="w2-hero-line" aria-hidden="true">
                  {splitWords(line).map((w, i) => (
                    <span className="w2-hero-w" key={`${w}-${i}`} style={{ '--wi': String(i) } as React.CSSProperties}>
                      {w}
                    </span>
                  ))}
                </span>
                {li === 1 && (
                  <svg className="r4-underline" viewBox="0 0 300 26" fill="none" preserveAspectRatio="none" aria-hidden="true">
                    <path
                      className="r4-underline-path"
                      d="M8 17 C 58 5, 108 22, 156 13 C 204 4, 252 20, 292 12"
                      stroke="var(--w-amber)"
                      strokeWidth="7"
                      strokeLinecap="round"
                      pathLength={100}
                    />
                  </svg>
                )}
              </span>
            ))}
          </h1>
          <p className="w2-lede">
            المقررات والجداول والاختبارات والنتائج لجامعتك، في حساب واحد. الطالب يتابع درسه،
            والأستاذ يصحّح ويتابع طلابه، والإدارة تتابع أرقام فصلها.
          </p>
          <div className="w2-hero-actions">
            <Link ref={magnet} to={ROUTES.authRegister} className="w2-btn w2-btn--accent w2-btn--lg">
              أنشئ حسابك
            </Link>
            <Link to={ROUTES.auth} className="w2-btn w2-btn--quiet w2-btn--lg">
              تسجيل الدخول
            </Link>
          </div>
        </div>

        {/* ── the product window: a real dashboard slice, layered ── */}
        <div className="r4-stage-wrap">
          <div className="r4-window" data-cursor-label="نموذج توضيحي" aria-hidden="true">
            <div className="r4-win-bar">
              <span className="r4-win-title">لوحة الطالب</span>
              <span className="r4-win-dots"><i /><i /><i /></span>
            </div>
            <div className="r4-win-body">
              <div className="r4-win-main">
                <b className="r4-win-course">التحليل الرياضي</b>
                <span className="r4-win-sub">محاضرة اليوم · <bdi>10:30</bdi></span>
                <i className="r4-card-bar r4-win-bar-fill" aria-hidden="true"><i style={{ inlineSize: '64%' }} /></i>
                <span className="r4-win-sub">تقدّم المقرر · <bdi>64%</bdi></span>
              </div>
              <div className="r4-win-day">
                <b>جدول اليوم</b>
                <span className="r4-chip">الإحصاء · <bdi>12:00</bdi></span>
                <span className="r4-chip">مختبر العلوم · <bdi>14:30</bdi></span>
              </div>
            </div>
          </div>

          {/* depth chips riding the window's edges (decorative) */}
          <div className="r4-cards" aria-hidden="true">
            <div className="r4-card r4-card--notif" data-float="d">
              <span className="r4-card-dot" aria-hidden="true" />
              <div className="r4-card-body">
                <b>صدرت نتيجة الاختبار</b>
                <span>التحليل الرياضي · <bdi>18/20</bdi></span>
              </div>
            </div>
            <div className="r4-card r4-card--lecture" data-float="b">
              <span className="r4-card-ico" data-tone="sky" aria-hidden="true" />
              <div className="r4-card-body">
                <b>التحليل الرياضي</b>
                <span>محاضرة اليوم · <bdi>10:30</bdi></span>
              </div>
            </div>
          </div>

          <MasteryPath />
        </div>
      </div>

      <div className="w2-hero-stats" data-w2-reveal data-w2-delay="4">
        {STATS.map((s, i) => (
          <span className="w2-hero-stat" key={s.label}>
            <b className="r4-num" ref={(el) => { numRefs.current[i] = el; }}>
              {arDigits(s.to)}
            </b>
            <span className="w2-hero-stat-label">{s.label}</span>
          </span>
        ))}
        <span className="w2-hero-sample">بيانات تجريبية من بيئة العرض</span>
      </div>

      <a href="#product" className="w2-hero-more" data-w2-reveal data-w2-delay="4">
        اطّلع على المنصّة
        <span className="w2-hero-more-arrow" aria-hidden="true">↓</span>
      </a>
    </section>
  );
}
