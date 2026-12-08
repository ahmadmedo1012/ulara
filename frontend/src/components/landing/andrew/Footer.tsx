/**
 * Footer — grammar §2 (10) + plan §3 #15: the dark closing band with a
 * giant wordmark, link columns, the CTA pair and the legal row.
 *
 * The columns, the identity statement and the legal doors are the
 * landing's own (r369 Footer) carried over verbatim — the same doors to
 * the same routes. The CTA pair is the funnel's fifth surface: one
 * register + one login (counts pinned in
 * tests/unit/landing-funnel.test.tsx).
 *
 * Arithmetic (the 120-unit mark, white 55/72% layers, the column grid)
 * lives in `styles/andrew/footer.css`.
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { initAndrewReveal } from './reveal';
import RivetedLabel from './Riveted';
import '../../../styles/andrew/footer.css';

const FOOTER_COLS = [
  {
    title: 'المنصّة',
    links: [
      { to: ROUTES.capabilities, label: 'القدرات' },
      { to: ROUTES.colleges, label: 'الكليات' },
      { to: ROUTES.community, label: 'المجتمع' },
      { to: ROUTES.competitions, label: 'المسابقات' },
    ],
  },
  {
    title: 'المساعدة',
    links: [
      { to: '/help', label: 'مركز المساعدة' },
      { to: '/contact', label: 'اتصل بنا' },
      { to: '/about', label: 'عن أُلارا' },
      { to: '/app-download', label: 'حمّل التطبيق' },
    ],
  },
] as const;

/* the nine legal/institutional doors — every one of them is a real
   route (App.tsx); the row rides the © bar, as in r369. */
const LEGAL_LINKS = [
  { to: '/legal/privacy', label: 'الخصوصية' },
  { to: '/legal/terms', label: 'الشروط' },
  { to: '/legal/cookies', label: 'ملفات التعريف' },
  { to: '/legal/accessibility', label: 'الوصولية' },
  { to: '/legal/security', label: 'الأمن' },
  { to: '/legal/data', label: 'بياناتك' },
  { to: '/about', label: 'عن أُلارا' },
  { to: '/help', label: 'المساعدة' },
  { to: '/contact', label: 'اتصل بنا' },
] as const;

export default function Footer() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => initAndrewReveal(rootRef.current), []);

  const year = new Date().getFullYear();

  return (
    <footer
      ref={rootRef}
      id="foot"
      className="andrew-band andrew-band--dark andrew-footer"
      data-andrew-dark="true"
    >
      <div className="andrew-shell">
        {/* the giant mark opens the fairway close — the reference parks its
            own wordmark at the top of the footer, above the CTA pair */}
        <p className="andrew-footer-mark andrew-reveal" aria-hidden="true">
          أُلارا<i>.</i>
        </p>

        {/* the reference's fairway opener: an ivory editorial line + the CTA
            pair right on the photo («Upgrade how you experience golf — on
            and off the course.» + two white pills). The pair stays the
            funnel's fifth surface — the same two doors, one register + one
            login, seated under the headline. */}
        <div className="andrew-footer-open andrew-reveal">
          <h2 className="andrew-footer-head">ارتقِ بمسارك الجامعي — داخل الحرم وخارجه.</h2>
          <div className="andrew-footer-cta andrew-reveal" data-delay="1">
            <Link to={ROUTES.authRegister} className="andrew-pill">
              <RivetedLabel label="أنشئ حسابك" />
            </Link>
            <Link to={ROUTES.auth} className="andrew-pill andrew-pill--ghost">
              <RivetedLabel label="تسجيل الدخول" />
            </Link>
          </div>
        </div>

        <div className="andrew-footer-grid">
          <div className="andrew-footer-brand">
            {/* the honest identity statement — the SAME sentence /about,
                /legal and the r369 footer render (one text, many seats) */}
            <p className="andrew-footer-note andrew-reveal">
              منصّة تعليمية تقنية مستقلّة. لا تنتمي إلى أيّ مؤسّسة تعليمية ولا تمثّلها؛ وبيانات العرض
              داخلها تخصّ «مساحة عمل أُلارا التجريبية» — مساحة اصطناعية بالكامل لأغراض العرض، لا
              تحاكي أي جامعة.
            </p>
          </div>

          {FOOTER_COLS.map((col) => (
            <nav key={col.title} className="andrew-footer-col" aria-label={col.title}>
              <p className="andrew-footer-title">{col.title}</p>
              <ul>
                {col.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="andrew-footer-legal">
          <span>© {year} أُلارا — جميع الحقوق محفوظة.</span>
          <nav aria-label="روابط قانونية">
            <ul>
              {LEGAL_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
