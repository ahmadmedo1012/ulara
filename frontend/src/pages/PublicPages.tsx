/**
 * PublicPages — R320 §D (c2-LEGAL) · the three public sheets.
 *
 * /about [C-04] · /help [C-05] · /contact [C-03]
 *
 * Same laws as the policy sheets (PAGES-GAP §6): every sentence from
 * real code/surfaces — the about page carries the landing's own
 * identity paragraph VERBATIM (nothing added: who-builds-it is a row
 * in LEGAL-TODO), the help page's nine answers each cite a real
 * surface, and the contact page invents NO channel — the early-access
 * register form IS the channel today, stated plainly.
 */
import { Link } from 'react-router-dom';
import { Children, isValidElement, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Glyph } from '../components/icons';
import { normalizeArabicSearch } from '../lib/search';
import { LIVE_CAPABILITIES, LIVE_COUNT } from '../data/landing-ledger';
import {
  LegalCell,
  LegalSectionBar,
  LegalSheet,
  PendingTag,
  useLegalMeta,
} from './legal/LegalSheet';
import { LEGAL_UPDATED } from './legal/LegalPages';
import { PublicShell } from '../components/landing/r369/pages/PublicShell';
import { Em, PageHead } from '../components/landing/r369/pages/sections';
import { Callout, FactRow, LinkRowCard, StickyToc } from './public-kit/kit';
import '../styles/public/public-editorial.css';

/* ═══ [C-04] عن أُلارا ═══════════════════════════════════════════════ */

/* r405 · W1 — the about sheet's own table of contents (the sections
 * below) and its real hero facts, derived from the same sources the
 * pages render (LIVE_COUNT from the ledger; the roles/docs counts from
 * the FAQ text and the nine public sheets themselves). */
/* r405 · W1 — the capability rows carry their own subject glyphs (the
 * same mapping as /capabilities). */
const ABOUT_CAP_ICONS = ['live', 'graduation', 'layers', 'upload', 'chat', 'calendar'] as const;

const ABOUT_TOC = [
  { id: 'about-statement', label: 'البيان' },
  { id: 'about-works', label: 'ما يعمل اليوم' },
  { id: 'about-roles', label: 'الأدوار' },
  { id: 'about-builders', label: 'من يبنيها' },
  { id: 'about-data', label: 'البيانات والسياسات' },
] as const;

export function AboutPage() {
  useLegalMeta({
    title: 'عن أُلارا',
    path: '/about',
    ogImage: 'product',
    description: 'بيان منصّة أُلارا المستقلّة كما هو، وما يعمل فيها اليوم، وروابط سياساتها.',
  });

  /* r369 slice B — the about sheet rides the warm world: PublicShell
   * chrome, the kit's PageHead, then the T1 article grammar (circled
   * numbers, world-card cells). Every word is the SAME text the r341
   * sheet carried (tests are law); the drafting frame, grain and
   * mono-bracket indices are retired. */
  return (
    <PublicShell>
      <StickyToc items={[...ABOUT_TOC]} label="محتويات الصفحة" />
      <div className="lg p369-t1">
        <PageHead
          n="01"
          icon="spark"
          kicker="بيان المنصّة"
          title={<>عن <Em>أُلارا</Em></>}
          lead="بيان المنصّة كما هو في صفحة البداية، ثم ما يعمل فيها اليوم، وروابط سياساتها."
          actions={(
            <>
              <Link to="/capabilities" className="w369-btn w369-btn-primary">سجلّ القدرات</Link>
              <Link to="/" className="w369-btn w369-btn-ghost">الصفحة الرئيسية</Link>
            </>
          )}
        />
        <FactRow
          facts={[
            { n: String(LIVE_COUNT).padStart(2, '0'), label: 'قدرات تعمل اليوم', icon: 'check' },
            { n: '05', label: 'أدوار للمستخدمين', icon: 'users' },
            { n: '09', label: 'وثائق وصفحات عامة', icon: 'file' },
          ]}
        />

        <section aria-labelledby="about-statement" data-w2-reveal>
          <div className="r405-statement">
            <div>
              <LegalSectionBar index={1} title="البيان" id="about-statement" />
              <LegalCell>
                {/* The landing's own identity paragraph, VERBATIM
                    (LandingPage.tsx:1346-1350 — the r188 honesty pin keeps
                    «اصطناعية بالكامل» contiguous on one source line; the same
                    discipline holds here). LEGAL-TODO row 14: nothing may be
                    added about who builds أُلارا until the owner states it. */}
                <p className="lg-p lg-p-statement">
                  منصّة تعليمية تقنية مستقلّة. لا تنتمي إلى أيّ مؤسّسة تعليمية ولا تمثّلها؛ وبيانات العرض داخلها تخصّ «مساحة عمل أُلارا التجريبية»: مساحة اصطناعية بالكامل لأغراض العرض، لا تحاكي أي جامعة.
                </p>
              </LegalCell>
            </div>
          </div>
        </section>

        <section aria-labelledby="about-works" data-w2-reveal>
          <LegalSectionBar index={2} title="ما يعمل اليوم" id="about-works" />
          <LegalCell>
            <ol className="p369-cap-list" aria-label="القدرات التي تعمل الآن">
              {LIVE_CAPABILITIES.map((cap, i) => (
                <li key={cap} className="p369-cap-row">
                  <span className="p369-cap-lead" aria-hidden><Glyph name={ABOUT_CAP_ICONS[i % ABOUT_CAP_ICONS.length] ?? 'check'} size={17} /></span>
                  <span className="p369-cap-text">{cap}</span>
                  <span className="p369-cap-check" aria-hidden><Glyph name="check" size={16} /></span>
                </li>
              ))}
            </ol>
            <p className="p369-cap-foot">
              <bdi dir="ltr">[{String(LIVE_COUNT).padStart(2, '0')}]</bdi> قدرات تعمل الآن. السجلّ الكامل، بما هو محاكاة وقيد التطوير، في
              {' '}<Link to="/capabilities" className="lg-link">صفحة السجلّ</Link>.
            </p>
          </LegalCell>
        </section>

        <section aria-labelledby="about-roles" data-w2-reveal>
          <LegalSectionBar index={3} title="خمسة أدوار، خمس مساحات" id="about-roles" />
          <ul className="r405-roles" aria-label="أدوار المنصّة">
            <li className="r405-role">
              <span className="r405-role-icon" aria-hidden><Glyph name="student" size={18} /></span>
              <p className="r405-role-title">الطالب</p>
              <p className="r405-role-body">مقرّراته وجدوله واختباراته ونتائجه، ومصفوفة إتقانه.</p>
            </li>
            <li className="r405-role">
              <span className="r405-role-icon" aria-hidden><Glyph name="teacher" size={18} /></span>
              <p className="r405-role-title">الأستاذ</p>
              <p className="r405-role-body">يبني المحاضرات والاختبارات، ويرى تقدّم صفّه في مصفوفة واحدة.</p>
            </li>
            <li className="r405-role">
              <span className="r405-role-icon" aria-hidden><Glyph name="admin" size={18} /></span>
              <p className="r405-role-title">إدارة المؤسسة</p>
              <p className="r405-role-body">المسجّلون يبنون الهيكل: الكليات والأقسام والقيد والتقارير.</p>
            </li>
            <li className="r405-role">
              <span className="r405-role-icon" aria-hidden><Glyph name="quality" size={18} /></span>
              <p className="r405-role-title">أخصائي الجودة</p>
              <p className="r405-role-body">مؤشّرات المقرّرات والبرامج، ومراجعة الاختبارات.</p>
            </li>
            <li className="r405-role">
              <span className="r405-role-icon" aria-hidden><Glyph name="owner" size={18} /></span>
              <p className="r405-role-title">مالك المنصّة</p>
              <p className="r405-role-body">تشغيل المنصّة ومؤسّساتها وصلاحياتها.</p>
            </li>
          </ul>
        </section>

        <section aria-labelledby="about-builders" data-w2-reveal>
          <LegalSectionBar index={4} title="من يبنيها" id="about-builders" />
          <LegalCell>
            <p className="lg-p">
              ما يمكن نشره عن من يبني أُلارا (الخلفية والفريق والتمويل) يُستكمل قبل الإطلاق؛
              لا نكتب هنا شيئًا قبل أن يقوله المالك.
              <PendingTag />
            </p>
          </LegalCell>
        </section>

        <section aria-labelledby="about-data" data-w2-reveal>
          <LegalSectionBar index={5} title="البيانات والسياسات" id="about-data" />
          <LinkRowCard
            title="اقرأ السياسات"
            links={[
              {
                to: '/legal/data',
                icon: 'layers',
                title: 'صفحة البيانات',
                body: 'الحدّ بين بيانات العرض الاصطناعية وبياناتك الحقيقية.',
              },
              {
                to: '/legal/privacy',
                icon: 'shield',
                title: 'سياسة الخصوصية',
                body: 'ما تجمعه أُلارا ولماذا، وأين يُخزَّن، وحقوقك.',
              },
              {
                to: '/legal/terms',
                icon: 'file',
                title: 'شروط الاستخدام',
                body: 'ما هي أُلارا بالضبط وما ليست، وقواعد الحساب والمحتوى.',
              },
            ]}
          />
        </section>

        <footer className="lg-colophon">
          <p className="lg-colophon-line">منصّة مستقلّة · بيانات العرض اصطناعية بالكامل</p>
          <p className="lg-colophon-stamp">
            آخر تحديث: <span className="lg-mono" dir="ltr">{LEGAL_UPDATED}</span>
          </p>
        </footer>
      </div>
    </PublicShell>
  );
}

/* ═══ [C-05] المساعدة والأسئلة الشائعة ══════════════════════════════ */

/** The nine FAQs — every answer cites a real surface (PAGES-GAP P1-5):
 * the five roles, the honest password-reset truth, the noscript line,
 * the reduced-motion paths, the theme toggle, the storage ledger, the
 * capability ledger, the print stylesheet. No invented support channels.
 *
 * r324 X15 — the pilot CREDENTIALS (@test.ly / the shared password)
 * ride `showPilotAccounts`: true on dev/preview builds and on a prod
 * build explicitly made with VITE_PILOT_HELP_ACCOUNTS=1 for the pilot
 * cohort. Default production builds get the honest credential-free
 * variants — a public help page never publishes a working password. */
/* r405 · W2 — each question carries its honest category; the chips row
 * derives from this table (never a second list). */
const faqs = (showPilotAccounts: boolean): ReadonlyArray<{ q: string; cat: string; a: ReactNode }> => [
  {
    q: 'كيف أجرّب المنصّة؟',
    cat: 'التجربة',
    a: showPilotAccounts ? (
      <>
        بحسابات الاختبار الموزّعة على المختبرين: بريد ينتهي بـ <bdi className="lg-code lg-mono" dir="ltr">@test.ly</bdi> وكلمة المرور <bdi className="lg-code lg-mono" dir="ltr">12345678</bdi>؛
        حساب واحد لكل دور، معروضة في لوحة «حسابات تجريبية» على صفحة الدخول في بيئة التطوير (زر «تعبئة»
        يملأ الحقول ثم «دخول» يدخل بها).
      </>
    ) : (
      <>
        حسابات التجربة تُوزّع على فريق المختبرين عند فتح كل مرحلة. إن كنت من المختبرين فاستخدم
        الحساب الذي وصلك من فريق أُلارا، وإن لم يصل بعدُ فانتظر فتح التسجيل من
        {' '}<Link to="/auth/register" className="lg-link">نموذج إنشاء الحساب</Link>.
      </>
    ),
  },
  {
    q: 'ما الأدوار المتاحة في المنصّة؟',
    cat: 'المنصّة والبيانات',
    a: (
      <>
        خمسة أدوار: <strong>طالب</strong> و<strong>أستاذ</strong> (ومعه المناصب القيادية: رئيس قسم وعميد)
        و<strong>إدارة المؤسسة</strong> (ومناصبها الإدارية: المسجل العام ومسجل كلية) و<strong>أخصائي جودة</strong> و<strong>مالك
        المنصّة</strong>؛ لكل دور لوحته وصلاحياته المفروضة في الخادم.
      </>
    ),
  },
  {
    q: 'نسيت كلمة المرور، ماذا أفعل؟',
    cat: 'الدخول',
    a: (
      <>
        اطلب رابط الاستعادة من <Link to="/auth/forgot-password" className="lg-link">صفحة استعادة كلمة المرور</Link>.
        إذا لم تصلك الرسالة، فتحقّق من مجلد البريد غير المرغوب فيه أو استخدم
        {' '}<Link to="/contact" className="lg-link">قناة التواصل</Link>.
        {' '}{showPilotAccounts ? (
          <>لحسابات <bdi className="lg-code lg-mono" dir="ltr">@test.ly</bdi> التجريبية، استخدم كلمة المرور
            {' '}<bdi className="lg-code lg-mono" dir="ltr">12345678</bdi> من <Link to="/auth" className="lg-link">صفحة الدخول</Link>.</>
        ) : (
          <>لحساب تجريبي، استخدم بيانات الحساب الذي وصلك من فريق التجربة في
            {' '}<Link to="/auth" className="lg-link">صفحة الدخول</Link>.</>
        )}
      </>
    ),
  },
  {
    q: 'ما المتصفحات المدعومة؟',
    cat: 'الجهاز والمتصفح',
    a: (
      <>
        المتصفحات الحديثة بإصداراتها الأخيرة (<bdi>Chrome</bdi> و<bdi>Edge</bdi> و<bdi>Firefox</bdi>
        و<bdi>Safari</bdi>) مع تشغيل الجافاسكربت، وإن
        كانت معطلة فستقابلك رسالة عربية واحدة تطلب تفعيلها وإعادة التحميل.
      </>
    ),
  },
  {
    q: 'هل يمكن تخفيف الحركة في الواجهة؟',
    cat: 'الجهاز والمتصفح',
    a: (
      <>
        نعم: فعّل «تقليل الحركة» في إعدادات نظامك وستنهار كل حركات الواجهة إلى ظهور هادئ، ولا يحتاج
        أي إعداد داخل المنصّة.
      </>
    ),
  },
  {
    q: 'كيف أبدّل المظهر الفاتح والداكن؟',
    cat: 'الجهاز والمتصفح',
    a: (
      <>
        بمفتاح المظهر في الشريط الجانبي داخل المنصّة، وعلى الشاشات الصغيرة من أعلى صفحة البداية،
        واختيارك يُحفظ على جهازك ويُستعاد في الزيارة التالية.
      </>
    ),
  },
  {
    q: 'ماذا تكتبون على جهازي؟',
    cat: 'المنصّة والبيانات',
    a: (
      <>
        كوكي واحد وتسعة مفاتيح تخزين محلي، لكل واحد غرض معلن؛ والجدول الكامل مع ما يُحذف عند الرفض في
        {' '}<Link to="/legal/cookies" className="lg-link">صفحة التخزين المحلي</Link>.
      </>
    ),
  },
  {
    q: 'ما الذي يعمل فعلًا وما الذي محاكاة؟',
    cat: 'المنصّة والبيانات',
    a: (
      <>
        سجلّ القدرات يفصل بصدق: <Link to="/capabilities" className="lg-link">«ما يعمل اليوم»</Link>؛ كل
        سطر فيه حقيقة نظام يمكن التحقق منها، وما هو محاكاة أو قيد التطوير موسوم كذلك.
      </>
    ),
  },
  {
    q: 'هل يمكن طباعة السياسات؟',
    cat: 'المنصّة والبيانات',
    a: (
      <>
        نعم؛ صفحات <bdi className="lg-code lg-mono" dir="ltr">/legal/*</bdi> مصمّمة للطباعة كوثيقة نظيفة بعمود واحد: أرسل أمر الطباعة
        من متصفحك مباشرة وستحصل على النص والإطارات الحاكمة وتاريخ آخر تحديث دون أي زخرفة شاشة.
      </>
    ),
  },
];

export function HelpPage() {
  useLegalMeta({
    title: 'المساعدة والأسئلة الشائعة',
    path: '/help',
    ogImage: 'product',
    description: 'إجابات قصيرة وصادقة عن أسئلة زوّار أُلارا، كل جواب يشير إلى سطح حقيقي في المنصّة، لا إلى وعود.',
  });

  /* r324 X15 — the credential-bearing FAQ variants render on dev/preview
   * builds, or a prod build explicitly made with VITE_PILOT_HELP_ACCOUNTS=1
   * for the pilot cohort. Default production: the honest, credential-free
   * answers. */
  const showPilotAccounts =
    import.meta.env.DEV || import.meta.env.VITE_PILOT_HELP_ACCOUNTS === '1';
  const faqList = faqs(showPilotAccounts);

  /* r405 · W2 — the help sheet gets reader agency: a client-side search
   * over the SAME nine answers (normalized Arabic, the lib/search fold),
   * honest category chips derived from the table itself, and matched
   * words highlighted in the questions. Nothing new is claimed; the
   * answers stay exactly what they were. */
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('الكل');
  const cats = useMemo(() => ['الكل', ...new Set(faqList.map((f) => f.cat))], [faqList]);
  /* r430 A2 — the search folds the ANSWER bodies too. Every answer
     is a ReactNode tree (links, <bdi> runs), so the old
     `typeof f.a === 'string' ? f.a : ''` read gave up on all nine:
     answer-only words (الطباعة, الجافاسكربت…) returned zero results
     while the field promised a search over the answers. The fold
     walks the same tree the reader sees — one source, no copy. */
  const answerTextOf = (node: ReactNode): string =>
    Children.toArray(node)
      .map((child) =>
        typeof child === 'string' || typeof child === 'number'
          ? String(child)
          : isValidElement(child)
            ? answerTextOf((child.props as { children?: ReactNode }).children)
            : '',
      )
      .join(' ');
  const visible = useMemo(() => {
    const q = normalizeArabicSearch(query);
    const norm = (t: string) => normalizeArabicSearch(t);
    return faqList.filter((f) => {
      if (cat !== 'الكل' && f.cat !== cat) return false;
      if (!q) return true;
      return norm(f.q).includes(q) || norm(f.cat).includes(q) || norm(answerTextOf(f.a)).includes(q);
    });
    // answerTextOf is a pure fold over the static faqList (module
    // table) — faqList identity is the honest dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faqList, query, cat]);
  const searchId = 'p369-faq-search';

  /* r424-a · A12 — Ctrl/⌘K focuses the help search from anywhere on
     the sheet (the Linear-docs/Stripe-support search-first pattern:
     the field advertises its shortcut instead of hiding it). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const el = document.getElementById(searchId);
        if (el instanceof HTMLInputElement) { el.focus(); el.select(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const clearSearch = () => {
    setQuery('');
    document.getElementById(searchId)?.focus();
  };
  const clearAll = () => {
    setQuery('');
    setCat('الكل');
    document.getElementById(searchId)?.focus();
  };

  /* r376 R4 — FAQPage structured data, derived from what the sheet ACTUALLY
   * renders (the same nine questions, the same answers, including the
   * credential-free production variants). Reading the mounted DOM keeps one
   * source of truth: no second copy of the copy to drift, and nothing can be
   * published to a crawler that a visitor does not see. */
  useEffect(() => {
    const questions = Array.from(document.querySelectorAll('.p369-faq-item')).map((item) => ({
      '@type': 'Question',
      name: (item.querySelector('.p369-faq-q-text')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: (item.querySelector('.p369-faq-a')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      },
    })).filter((q) => q.name.length > 0 && q.acceptedAnswer.text.length > 0);
    if (questions.length === 0) return undefined;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.faq = 'help';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: questions,
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [faqList]);

  /* r369 slice B — the help sheet rides the warm world: PublicShell
   * chrome, the kit's PageHead, then the FAQ as world cards. The R333
   * P-G3a native details/summary accordion stays; the [nn] mono index
   * becomes the circled number and the chevron the duotone glyph. The
   * first question opens by default so the affordance is discoverable.
   * PI-REC reconciliation: the question text keeps its heading outline
   * (R320 §D pins nine level-2 headings on this page) — the h2 rides
   * INSIDE the summary (valid: summary = one optional heading). */
  return (
    <PublicShell>
      {/* r424-a · A8: the r424-help seat — a tighter head so the
          search + first answers own the first fold (public-editorial.css). */}
      <div className="lg p369-t1 r424-help">
        <PageHead
          n="02"
          icon="info"
          kicker="أسئلة الزوّار"
          /* r420 A6: the break is pinned before «و» — balanced wrap
             left «المساعدة و» on line one, orphaning the conjunction
             that belongs to «والأسئلة الشائعة» on line two. The
             space text node survives the <br/>, so the h1 text is
             byte-identical («المساعدة والأسئلة الشائعة»). */
          title={<>المساعدة <br />و<Em>الأسئلة الشائعة</Em></>}
          lead="تسعة أسئلة يسألها الزوار فعلًا، وكل جواب يستند إلى ما يعمل اليوم في المنصّة، بلا تجميل."
          actions={(
            <>
              <Link to="/capabilities" className="w369-btn w369-btn-primary">سجلّ القدرات</Link>
              <Link to="/contact" className="w369-btn w369-btn-ghost">قناة التواصل</Link>
            </>
          )}
        />

        {/* r420e · A — the engraved wireframe plate is retired from
         * this head: it read as a placeholder frame and pushed the
         * search seat below the fold at 1440. Type-only head now;
         * the search and answers are the first thing the eye meets.
         * The plate component stays in the ink family (how/brand
         * seats unchanged) — only this seat is removed. */}
        {/* r405 · W2 — the search seat + the category chips (44px floor,
            aria-pressed state, derived from the faqs table). */}
        <div className="r405-help-controls" data-w2-reveal>
          <div className="r405-help-search">
            <span className="r405-help-search-icon" aria-hidden="true"><Glyph name="search" size={17} /></span>
            <input
              id={searchId}
              type="search"
              name="q"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في الأسئلة"
              aria-label="ابحث في الأسئلة الشائعة"
              autoComplete="off"
            />
            {/* r424-a · A12 — the shortcut hint rides the field's end
                until the reader types; the explicit clear (44px)
                replaces it then (the native webkit × is suppressed in
                CSS so one clear affordance exists in every engine). */}
            {!query && (
              /* r430 A2 — NO dir="ltr" on this cluster: it flipped the
                 logical inset (inset-inline-end resolved to the
                 inline-START edge on this element's own direction),
                 parking Ctrl+K over the placeholder at the field's
                 start instead of the reserved end seat. The Latin
                 key names still render as isolated bidi runs. */
              <span className="r405-help-kbd" aria-hidden="true">
                <kbd>Ctrl</kbd><kbd>K</kbd>
              </span>
            )}
            {query && (
              <button
                type="button"
                className="r405-help-clear"
                aria-label="مسح البحث"
                onClick={clearSearch}
              >
                <Glyph name="close" size={16} />
              </button>
            )}
          </div>
          <div className="r405-help-chips" role="group" aria-label="تصنيف الأسئلة">
            {cats.map((c) => {
              /* r424-a · A12 — per-category counts ride the chips,
                 derived from the same faqs table (nothing invented);
                 aria-hidden so the button's name stays the category. */
              const n = c === 'الكل' ? faqList.length : faqList.filter((f) => f.cat === c).length;
              return (
                <button
                  key={c}
                  type="button"
                  className="r405-help-chip"
                  aria-pressed={cat === c}
                  data-on={cat === c || undefined}
                  onClick={() => setCat(c)}
                >
                  {c}
                  <span className="r405-help-chip-n" dir="ltr" aria-hidden="true">{n}</span>
                </button>
              );
            })}
          </div>
          <p className="r405-help-count" role="status">
            {visible.length === faqList.length
              ? `عدد الأسئلة: ${visible.length}`
              : `نتائج البحث: ${visible.length} من ${faqList.length}`}
          </p>
        </div>

        <div className="p369-faq" data-w2-reveal>
          {visible.map((f) => {
            /* highlight the matched run inside the question (raw
               occurrence; the normalized fold already decided the
               match). */
            const at = query.trim().length > 0 ? f.q.indexOf(query.trim()) : -1;
            const mark = at >= 0 ? f.q.slice(at, at + query.trim().length) : null;
            const parts = mark
              ? [f.q.slice(0, at), mark, f.q.slice(at + mark.length)]
              : null;
            const idx = faqList.indexOf(f);
            return (
              <details className="p369-faq-item" key={f.q} open={idx === 0 && !query}>
                <summary className="p369-faq-q">
                  <span className="p369-article-num" dir="ltr" aria-hidden="true">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h2 className="p369-faq-q-text">
                    {parts ? (
                      <>{parts[0]}<mark className="r405-mark">{parts[1]}</mark>{parts[2]}</>
                    ) : f.q}
                  </h2>
                  <span className="p369-faq-caret" aria-hidden="true">
                    <Glyph name="chevronDown" size={18} />
                  </span>
                </summary>
                <p className="p369-faq-a">{f.a}</p>
              </details>
            );
          })}
          {visible.length === 0 && (
            /* r424-a · A12 — the empty state stops being a dead end:
               glyph seat + heading + the recovery actions inline
               (clear back to all nine, or the one real channel). */
            <div className="r405-help-empty" role="status">
              <span className="r405-help-empty-icon" aria-hidden="true">
                <Glyph name="search" size={22} />
              </span>
              <h3 className="r405-help-empty-title">لا نتائج تطابق بحثك</h3>
              <p className="r405-help-empty-copy">
                جرّب كلمة أخرى، أو امسح البحث لعرض الأسئلة كلها، أو تواصل معنا من صفحة التواصل.
              </p>
              <div className="r405-help-empty-actions">
                <button type="button" className="w369-btn w369-btn-primary" onClick={clearAll}>
                  مسح البحث
                </button>
                <Link to="/contact" className="w369-btn w369-btn-ghost">صفحة التواصل</Link>
              </div>
            </div>
          )}
        </div>

        {/* r405 · W2 — the honest closing door: the search may not
         * answer everything; the one real channel is a click away. */}
        <p className="r405-help-still" data-w2-reveal>
          لم تجد جوابك؟ اكتب لنا من
          {' '}<Link to="/contact" className="lg-link">صفحة التواصل</Link>،
          وما يصل عبرها يقرؤه المشغّل.
        </p>

        <footer className="lg-colophon">
          <p className="lg-colophon-line">منصّة مستقلّة · بيانات العرض اصطناعية بالكامل</p>
          <p className="lg-colophon-stamp">
            آخر تحديث: <span className="lg-mono" dir="ltr">{LEGAL_UPDATED}</span>
          </p>
        </footer>
      </div>
    </PublicShell>
  );
}

/* ═══ [C-03] التواصل والتسجيل المبكر ════════════════════════════════ */

export function ContactPage() {
  useLegalMeta({
    title: 'التواصل والتسجيل المبكر',
    path: '/contact',
    description: 'قناة التواصل المتاحة مع منصّة أُلارا: التسجيل المبكر، بلا بريد ولا هواتف مخترعة.',
  });

  /* r405 · W2 — the channel map: the same honest four sections, now
   * designed — the one channel as the primary CTA card (verb + object,
   * the register form it actually is), the not-yet list as a calm
   * negative card, the response window as an honest pending note, and
   * the security path as a link row. No channel is invented; the pinned
   * sentence stays verbatim where it always was. */
  return (
    <LegalSheet
      title="التواصل والتسجيل المبكر"
      lede="لا نخترع قنوات تواصل. هذه هي القناة المتاحة فعلًا اليوم، مكتوبة كما هي."
      updated={LEGAL_UPDATED}
    >
      <LegalSectionBar index={1} title="القناة المتاحة" id="contact-channel" />
      <div className="r405-channel-card" data-w2-reveal>
        <div className="r405-channel-copy">
          <p className="lg-p">
            التسجيل المبكر من صفحة البداية هو قناة التواصل المتاحة حاليًا، ولا بريد عام في
            مرحلة الإطلاق. اطلب من
            {' '}<Link to="/auth/register" className="lg-link">نموذج إنشاء الحساب الجامعي</Link>،
            وما يصل عبره هو ما يقرؤه المشغّل.
          </p>
        </div>
        <Link to="/auth/register" className="w369-btn w369-btn-primary r405-channel-cta">
          <Glyph name="mail" size={16} />
          افتح نموذج إنشاء الحساب
        </Link>
      </div>

      <LegalSectionBar index={2} title="ما لا نملكه بعد" id="contact-none" />
      <ul className="r405-notyet" data-w2-reveal>
        <li><Glyph name="close" size={14} aria-hidden /> بريد عام</li>
        <li><Glyph name="close" size={14} aria-hidden /> هاتف للدعم</li>
        <li><Glyph name="close" size={14} aria-hidden /> حسابات على منصات التواصل</li>
      </ul>
      <p className="lg-p r405-notyet-note">
        أي قناة تُضاف ستُعلن هنا أولًا، ولن نطلب بياناتك عبر أي طريق آخر.
      </p>

      <LegalSectionBar index={3} title="زمن الاستجابة" id="contact-sla" />
      <Callout icon="clock" title="ما لم يُستكمل بعد">
        <p>
          لا نعد بمدة استجابة لم تُقرّ بعد. نافذة الرد الملتزمة <PendingTag />.
        </p>
      </Callout>

      <LegalSectionBar index={4} title="الأمور الأمنية" id="contact-security" />
      <LinkRowCard
        title="بلاغات الأمن"
        links={[
          {
            to: '/legal/security',
            icon: 'shield',
            title: 'صفحة الأمن والإفصاح المسؤول',
            body: 'الضوابط المطبَّقة فعليًا وطريق الإبلاغ عن الثغرات.',
          },
        ]}
      />
    </LegalSheet>
  );
}
