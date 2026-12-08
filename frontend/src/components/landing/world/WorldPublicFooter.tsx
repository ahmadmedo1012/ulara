/**
 * WorldPublicFooter — the one public footer for the world surfaces.
 *
 * Owns the funnel's closing doors: ONE primary register («أنشئ حسابك»)
 * and ONE ghost login («تسجيل الدخول») — plus the honest sitemap of the
 * real public routes and the «بيانات تجريبية» disclosure line for the
 * preview surfaces. No invented entities: every link points to a route
 * that exists.
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';

export default function WorldPublicFooter() {
  return (
    <footer className="w2-footer">
      <div className="w2-footer-cta" data-w2-reveal>
        <div className="w2-footer-cta-copy">
          <h2 className="w2-footer-title">ابدأ مسارك في أُلارا اليوم</h2>
          <p className="w2-footer-lede">
            حساب واحد لكل شيء: المقررات، الجداول، الاختبارات، والنتائج — من أول يوم حتى التخرّج.
          </p>
        </div>
        <div className="w2-footer-cta-actions">
          <Link to={ROUTES.authRegister} className="w2-btn w2-btn--accent">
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
            منصّة أكاديمية متكاملة، عربية أولًا، تعمل لخدمة الجامعات ومؤسسات التعليم العالي.
          </p>
        </div>
        <nav className="w2-footer-col" aria-label="المنصّة">
          <h3>المنصّة</h3>
          <Link to={ROUTES.colleges}>المؤسسات والكليات</Link>
          <Link to={ROUTES.capabilities}>المزايا</Link>
          <a href="/campus">الحرم الجامعي</a>
          <Link to={ROUTES.vision}>الرؤية</Link>
        </nav>
        <nav className="w2-footer-col" aria-label="الدعم">
          <h3>الدعم</h3>
          <Link to="/help">مركز المساعدة</Link>
          <Link to="/contact">تواصل معنا</Link>
          <a href="/app">تطبيق الجوال</a>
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

      <div className="w2-footer-fine">
        <p>© <span dir="ltr">2026</span> أُلارا — جميع الحقوق محفوظة.</p>
        <p>البيانات الظاهرة في نُسخ العرض على هذه الصفحة بيانات تجريبية لبيئة العرض.</p>
      </div>
    </footer>
  );
}
