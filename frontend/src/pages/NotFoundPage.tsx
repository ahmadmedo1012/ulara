/**
 * NotFoundPage — the designed 404 surface for routes that don't match.
 *
 * r369 slice B — rebuilt on PublicShell (the T5 focus template): the
 * warm nav + footer, the kit's PageHead with ONE amber underlined word,
 * the line-drawn mk-ill `not-found` scene kept (r280), and the three
 * ways back as world pills. The r313 drafting frame, grain film and
 * mono coordinates are retired grammar; the sr-only «خطأ 404.» carrier
 * stays. The exits: home (primary), the colleges directory (ruling #9,
 * guests land here without the app shell), and login for the returning
 * student whose stale deep-link 404'd (r164b).
 * Reachable via:
 *   - the explicit /404 route (used by the audit harness)
 *   - the catch-all *  route at the end of App.tsx
 */
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Glyph } from '../components/icons';
import { Illustration } from '../components/illustrations/Illustration';
import { usePageTitle } from '../hooks/usePageTitle';
import { normalizeArabicSearch } from '../lib/search';
import { PublicShell } from '../components/landing/r369/pages/PublicShell';
/* r420 P5 · kinetic display title (bound final punctuation). */
import { KineticHeading } from '../components/kinetic/KineticHeading';
/* r420 P5 · the way home, pinned in the phone thumb zone. */
import { StickyCta } from './public-kit/StickyCta';
import { PageHead } from '../components/landing/r369/pages/sections';
import '../styles/errors.css';
import '../styles/public/public-editorial.css';

/* r405 · W4 — the recovery search: every route below is REAL (the
 * public family the sitemap itself lists). A stale deep link usually
 * means one of these; typing finds it in one field instead of three
 * blind CTAs. Client-side only, honest labels, no invented pages. */
const SEARCHABLE_ROUTES = [
  { to: '/', label: 'الصفحة الرئيسية' },
  { to: '/capabilities', label: 'سجلّ القدرات: ما يعمل اليوم' },
  { to: '/colleges', label: 'الكليات' },
  { to: '/colleges/leaderboard', label: 'لوحة ترتيب الكليات' },
  { to: '/campus', label: 'بيئة العمل الرقمية' },
  { to: '/about', label: 'عن أُلارا' },
  { to: '/help', label: 'المساعدة والأسئلة الشائعة' },
  { to: '/contact', label: 'التواصل' },
  { to: '/app', label: 'تطبيق الجوال' },
  { to: '/auth', label: 'تسجيل الدخول' },
  { to: '/auth/register', label: 'إنشاء حساب' },
  { to: '/legal/privacy', label: 'سياسة الخصوصية' },
  { to: '/legal/terms', label: 'شروط الاستخدام' },
  { to: '/legal/cookies', label: 'ملفات تعريف الارتباط' },
  { to: '/legal/accessibility', label: 'بيان إمكانية الوصول' },
  { to: '/legal/security', label: 'الأمن والإفصاح المسؤول' },
  { to: '/legal/data', label: 'البيانات وبيانات العرض' },
] as const;

export default function NotFoundPage() {
  usePageTitle('الصفحة غير موجودة');
  /* r420 A6: the sticky bar repeats this primary — it retires while
     the in-flow button is on screen (no duplicate action at 390). */
  const primaryRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const q = normalizeArabicSearch(query);
    if (!q) return [];
    return SEARCHABLE_ROUTES.filter((r) => normalizeArabicSearch(r.label).includes(q) || r.to.includes(q));
  }, [query]);
  return (
    <PublicShell>
      <div className="p369-t5 p369-t5-err">
        <span className="sr-only">خطأ 404.</span>
        <div className="p369-notfound-ill gfx-arch-plate" aria-hidden="true">
          <Illustration name="not-found" />
        </div>
        <PageHead
          n="؟"
          icon="compass"
          kicker="الصفحة غير موجودة"
          title={<KineticHeading className="kh-cine" text="هذه الصفحة تغيّبت عن الحضور" />}
          lead="الرابط الذي فتحته لا يطابق أيّ صفحة في أُلارا؛ ربّما تغيّر عنوانها أو وُرِد بشكل غير دقيق."
          actions={(
            <>
              <Link to="/" className="w369-btn w369-btn-primary" ref={(el) => { primaryRef.current = el; }}>
                العودة إلى الرئيسية
                <Glyph name="arrowLeft" size={16} />
              </Link>
              <Link to="/colleges" className="w369-btn w369-btn-ghost">تصفح الكليات</Link>
              <Link to="/auth" className="w369-btn w369-btn-ghost">تسجيل الدخول</Link>
            </>
          )}
        />

        {/* r405 · W4 — the recovery search: type where you meant to go;
            results are quiet rows of REAL public routes only. */}
        <div className="r405-404-search" data-w2-reveal>
          <div className="r405-help-search">
            <span className="r405-help-search-icon" aria-hidden="true"><Glyph name="search" size={17} /></span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن الصفحة التي تقصدها"
              aria-label="ابحث عن صفحة في أُلارا"
              autoComplete="off"
              /* r438 C3 touch matrix: the magnifier key on the mobile keyboard. */
              inputMode="search"
              enterKeyHint="search"
            />
          </div>
          {results.length > 0 && (
            <ul className="r405-404-results">
              {results.map((r) => (
                <li key={r.to}>
                  <Link to={r.to}>
                    <span>{r.label}</span>
                    <bdi className="lg-mono" dir="ltr">{r.to}</bdi>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {query.trim().length > 0 && results.length === 0 && (
            <p className="r405-404-none" role="status">لا صفحة بهذا الاسم؛ جرّب كلمة أخرى أو ابدأ من الصفحة الرئيسية.</p>
          )}
        </div>
      </div>
      <StickyCta twinRef={primaryRef}>
        <Link to="/" className="w369-btn w369-btn-primary">
          العودة إلى الرئيسية
          <Glyph name="arrowLeft" size={16} />
        </Link>
      </StickyCta>
    </PublicShell>
  );
}
