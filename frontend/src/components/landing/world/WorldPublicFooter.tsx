/**
 * WorldPublicFooter — r404 W3 «the mega footer».
 *
 * Kept by contract (funnel + e2e): ONE primary register door
 * («أنشئ حسابك»), ONE ghost login, the honest sitemap of real routes,
 * the .w2-wordmark, and both disclosure lines. Added: the GIANT
 * Jomhuria wordmark band that closes the page (cropped at the seam),
 * a light/dark/system theme toggle riding the real theme store, and a
 * magnetic back-to-top key on fine pointers.
 */
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { useThemeStore } from '../../../stores/theme.store';
import { usePointerLife } from '../../../lib/life/useLife';
import { gsap, stageReducedMotion, useGSAP } from '../../../lib/motion/stage';
import '../../../styles/public/public-footer.css';
import '../../../styles/landing/landing-footer.css';
import '../../../styles/landing/stage2-artdir.css';
import '../../../styles/landing/landing-rhythm-r422.css';
/* r424 L3 — closing-beat composition (window settles, CTAs aligned). */
import '../../../styles/landing/landing-footer-r424.css';

const MODE_LABEL: Record<'light' | 'dark' | 'system', string> = {
  light: 'النهاري',
  dark: 'الليلي',
  system: 'حسب النظام',
};

export default function WorldPublicFooter() {
  const mode = useThemeStore((s) => s.mode);
  const cycle = useThemeStore((s) => s.cycle);
  const magnet = usePointerLife<HTMLAnchorElement>('magnet');
  const ctaRef = useRef<HTMLDivElement>(null);

  /* r422 W1 → r424 L3 — the closing beat: the account window arrives
     and SETTLES beside the copy on its amber plinth (it used to fold
     flat and vanish — the gesture read as a disappearance). Scrubbed
     by scroll; reduced motion keeps the finished still beat. */
  const giantRef = useRef<HTMLDivElement>(null);
  const ctaMagnet = usePointerLife<HTMLAnchorElement>('magnet');
  useGSAP(
    () => {
      const beat = ctaRef.current;
      if (!beat || stageReducedMotion()) return;
      const win = beat.querySelector('.r4-close-window');
      const key = beat.querySelector('.r4-close-key');
      if (!win || !key) return;
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: beat,
          start: 'top 92%',
          end: 'top 30%',
          scrub: 0.5,
        },
      });
      /* r424 L3 — arrive → SETTLE: the window lands beside the copy
         and stays (soft overshoot as it seats on its amber plinth);
         nothing folds away. Transform/opacity only. */
      tl.from(win, { y: 72, opacity: 0.001, rotate: 2.5, scale: 0.92, duration: 0.5, ease: 'power3.out' })
        .to(win, { y: -8, rotate: 0, duration: 0.18, ease: 'power2.out' }, 0.5)
        .to(win, { y: 0, duration: 0.16, ease: 'power2.inOut' }, 0.68)
        .from(key, { opacity: 0.001, scaleX: 0.4, duration: 0.4, ease: 'power2.out' }, 0.3);
    },
    { scope: ctaRef },
  );

  /* r424 L3 — the giant wordmark wipes up by mask as it enters the
     viewport (clip-path only; RM keeps the finished word). */
  useGSAP(
    () => {
      const giant = giantRef.current;
      if (!giant || stageReducedMotion()) return;
      const word = giant.querySelector('.r4-footer-giant-word');
      if (!word) return;
      gsap.fromTo(word,
        { clipPath: 'inset(100% 0% 0% 0%)', y: 40 },
        {
          clipPath: 'inset(0% 0% 0% 0%)', y: 0, ease: 'none',
          scrollTrigger: { trigger: giant, start: 'top 95%', end: 'top 55%', scrub: 0.5 },
        });
    },
    { scope: giantRef },
  );

  /* r416: w369-footer hook retained — the r323 loader-overlap belt
     polls for the footer seat by this class (its consent leg keys
     off the mounted footer); public-footer.css silences the legacy
     graphics-system seam pseudo so the world footer paints unchanged. */
  return (
    <footer className="w2-footer r4-footer w369-footer">
      <div className="w2-footer-cta" ref={ctaRef}>
        {/* the closing beat: the account window folds into the amber key
            (decorative — the real door is the primary button below) */}
        <div className="r4-close-beat" aria-hidden="true">
          <div className="r4-close-window">
            <div className="r4-close-window-bar">
              <i /><i /><i />
              <span>ulara.app · حسابك</span>
            </div>
            <div className="r4-close-window-body">
              <span className="r4-close-window-row"><b>المقررات</b> في مكانها</span>
              <span className="r4-close-window-row"><b>الجدول</b> محدَّث</span>
              <span className="r4-close-window-row"><b>النتائج</b> وصلت</span>
            </div>
          </div>
          <span className="r4-close-key" />
        </div>
        <div className="w2-footer-cta-copy">
          <h2 className="w2-footer-title">ابدأ من حساب واحد.</h2>
          <p className="w2-footer-lede">
            حساب واحد لكل شيء: المقررات والجداول والاختبارات والنتائج، من أول يوم حتى التخرّج.
          </p>
        </div>
        <div className="w2-footer-cta-actions">
          {/* r416: the legacy w369-btn-primary hook stays on the footer's
              amber primary — the r383 forced-colors belt's normal-mode
              leg measures this class's zero border on `/` (the world
              landing retired the w369 button system; the amber fill is
              already the w369-primary paint in fixes-round2). */}
          <Link to={ROUTES.authRegister} className="w2-btn w2-btn--accent w369-btn-primary" ref={ctaMagnet}>
            أنشئ حسابك
          </Link>
          <Link to={ROUTES.auth} className="w2-btn w2-btn--quiet">
            تسجيل الدخول
          </Link>
        </div>
      </div>

      <div className="w2-footer-grid">
        <div className="w2-footer-brand">
          <Link to={ROUTES.root} className="w2-wordmark">
            أُلارا<i>.</i>
          </Link>
          <p className="w2-footer-note">
            منصّة عربية للجامعات ومؤسسات التعليم العالي.
          </p>
        </div>
        <nav className="w2-footer-col" aria-label="المنصّة">
          <h3>المنصّة</h3>
          <Link to={ROUTES.colleges}>المؤسسات والكليات</Link>
          <Link to={ROUTES.capabilities}>المزايا</Link>
          {/* r410: SPA <Link> — the raw <a> triggered a full document reload
              (losing SPA state; theme flash via the boot script) while the
              adjacent columns ride react-router. */}
          <Link to="/campus">بيئة العمل الرقمية</Link>
          <Link to={ROUTES.vision}>الرؤية</Link>
        </nav>
        <nav className="w2-footer-col" aria-label="الدعم">
          <h3>الدعم</h3>
          <Link to="/help">مركز المساعدة</Link>
          <Link to="/contact">تواصل معنا</Link>
          <Link to="/app">تطبيق الجوال</Link>
          <a href="#faq">الأسئلة الشائعة</a>
        </nav>
        <nav className="w2-footer-col" aria-label="القانونية">
          <h3>القانونية</h3>
          <Link to="/legal/privacy">الخصوصية</Link>
          <Link to="/legal/terms">الشروط</Link>
          <Link to="/legal/accessibility">إمكانية الوصول</Link>
          <Link to="/legal/security">الأمان</Link>
        </nav>
      </div>

      {/* the giant wordmark closes the page — decorative, cropped at the seam;
          r424 L3: revealed by a masked wipe as it enters */}
      <div className="r4-footer-giant" aria-hidden="true" ref={giantRef}>
        <span className="r4-footer-halo" data-tone="peach" />
        <span className="r4-footer-halo" data-tone="sky" />
        <span className="r4-footer-giant-word">أُلارا<i>.</i></span>
      </div>

      <div className="w2-footer-fine">
        <p>© <span dir="ltr">2026</span> أُلارا. جميع الحقوق محفوظة.</p>
        <p>البيانات الظاهرة في نُسخ العرض على هذه الصفحة بيانات تجريبية لبيئة العرض.</p>
        <div className="r4-footer-tools">
          <button
            type="button"
            className="r4-footer-theme"
            onClick={cycle}
            aria-label={`المظهر: ${MODE_LABEL[mode]} · تبديل`}
          >
            {/* sun / moon / auto glyph follows the mode */}
            <svg viewBox="0 0 20 20" aria-hidden="true">
              {mode === 'light' && <circle cx="10" cy="10" r="4.5" className="r4-theme-core" />}
              {mode === 'light' && (
                <g className="r4-theme-rays">
                  <line x1="10" y1="1.5" x2="10" y2="3.6" />
                  <line x1="10" y1="16.4" x2="10" y2="18.5" />
                  <line x1="1.5" y1="10" x2="3.6" y2="10" />
                  <line x1="16.4" y1="10" x2="18.5" y2="10" />
                  <line x1="4" y1="4" x2="5.5" y2="5.5" />
                  <line x1="14.5" y1="14.5" x2="16" y2="16" />
                  <line x1="4" y1="16" x2="5.5" y2="14.5" />
                  <line x1="14.5" y1="5.5" x2="16" y2="4" />
                </g>
              )}
              {mode === 'dark' && (
                <path
                  className="r4-theme-core"
                  d="M15.5 12.3A6.6 6.6 0 0 1 7.7 4.5a6.6 6.6 0 1 0 7.8 7.8Z"
                  transform="translate(0 0)"
                />
              )}
              {mode === 'system' && (
                <g className="r4-theme-auto">
                  <rect x="2.5" y="4" width="15" height="10" rx="2" fill="none" strokeWidth="1.6" />
                  <line x1="6.5" y1="16.8" x2="13.5" y2="16.8" strokeWidth="1.6" />
                </g>
              )}
            </svg>
            <span>المظهر: {MODE_LABEL[mode]}</span>
          </button>
          <a href="#top" className="r4-footer-top" ref={magnet}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 16V4.8M10 4.8 5.4 9.4M10 4.8l4.6 4.6" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>إلى الأعلى</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
