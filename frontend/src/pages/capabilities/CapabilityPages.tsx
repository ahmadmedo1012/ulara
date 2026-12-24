import { Link } from 'react-router-dom';
import { usePublicFragmentHistory } from '../../hooks/usePublicFragmentHistory';
import { LIVE_CAPABILITIES, LIVE_COUNT, VISION_STATUS } from '../../data/landing-ledger';
import { Glyph } from '../../components/icons';
import { PublicShell } from '../../components/landing/r369/pages/PublicShell';
import { Em, PageHead, ArticleSection } from '../../components/landing/r369/pages/sections';
import { useLegalMeta } from '../legal/LegalSheet';
import { Callout, FactRow, StickyToc } from '../public-kit/kit';
import '../../styles/public/public-editorial.css';
/* r424-a · A9 — world h1 rung on this sheet's own chunk (see sheet). */
import '../../styles/public/public-sheets-r424.css';
import '../../styles/public/terminal-public-entry.css';
import '../../styles/public/terminal-ledger.css';
/* r424-a · A9 — the Em heads rise word-by-word (rich kinetic contract);
   string heads ride ArticleSection's string case. */
import { KineticHeading } from '../../components/kinetic/KineticHeading';

/** /capabilities — «السجلّ» (R313 · WP-A1 · r369 slice B).
 *
 * The honest ledger page, unchanged in substance:
 *   · ما يعمل اليوم — the capability matrix: every row is a real
 *     product truth (system feature state), numbered, checked, with the
 *     bracketed count in the footer line;
 *   · إلى أين — the honest status pairs: live / simulated /
 *     in-development, exactly as the system is today;
 *   · مساحة العمل — the demo-workspace summary: the honest
 *     three-faculty set + the demo-data disclosure, linking to
 *     /colleges (Phase Ω: the platform has no university registry —
 *     institutions build their own).
 * r369: the sheet rides PublicShell + the kit; the drafting chrome,
 * mono-bracket indices and hairline grammar are retired. Every word
 * stays as the system states it.
 */
/* r405 · W1 — one glyph per capability (the differentiation the
 * monotonous rows lacked); the icons map to the capability's own
 * subject: live lecture, exams, the matrix, research upload, messaging,
 * the weekly schedule. */
const CAP_ICONS = ['live', 'graduation', 'layers', 'upload', 'chat', 'calendar'] as const;

export function CapabilitiesPage() {
  /* r376 R4 — a public page answers a crawler with its own title,
   * description and canonical (the SPA inherits index.html's landing set
   * otherwise). */
  useLegalMeta({
    title: 'سجلّ القدرات: ما يعمل اليوم',
    path: '/capabilities',
    description:
      'سجلّ صادق لقدرات أُلارا: ما يعمل اليوم، وما هو تجريبي، وما هو قيد التطوير. بلا تجميل ولا وعود.',
  });
  usePublicFragmentHistory(true, '.p369-main :is(#cap-live, #cap-next, #cap-demo)');
  /* the count of non-live statuses is derived from the same table the
     section renders — no invented numbers */
  const notLive = VISION_STATUS.filter((s) => !s.live).length;
  return (
    <PublicShell presentation="terminal-ledger">
      <StickyToc
        label="محتويات الصفحة"
        items={[
          { id: 'cap-live', label: 'ما يعمل اليوم' },
          { id: 'cap-next', label: 'تجريبي وقيد التطوير' },
          { id: 'cap-demo', label: 'مساحة العمل' },
        ]}
      />
      <div className="lg p369-t1">
        {/* r390 — the Arabic comma rides INSIDE the emphasised span so the line
            breaker cannot orphan it at the 1440 wrap (measured: it landed at the
            far edge of the second line when it sat outside the inline-block). */}
        <PageHead
          n="05"
          icon="check"
          kicker="سجلّ القدرات"
          title={<KineticHeading>ما يعمل <Em>اليوم،</Em> وما هو تجريبي</KineticHeading>}
          lead="كل رقم يُحسب من حالة الميزات في النظام: يتغيّر مع التحديثات، لا مع الحملات."
          actions={(
            <>
              <Link to="/campus" className="w369-btn w369-btn-primary" aria-label="بيئة العمل الرقمية: لقطات من المنصّة">بيئة العمل الرقمية</Link>
              <Link to="/colleges" className="w369-btn w369-btn-ghost">كيف تُبنى الكليات</Link>
            </>
          )}
        />
        <FactRow
          facts={[
            { n: String(LIVE_COUNT).padStart(2, '0'), label: 'قدرات تعمل الآن', icon: 'check' },
            { n: String(notLive).padStart(2, '0'), label: 'تجريبي أو قيد التطوير', icon: 'clock' },
          ]}
        />
        {/* r420e · A — the wireframe ledger plate is retired from
         * this head: a 765px empty frame with a gold star doodle
         * read as a placeholder and pushed the real ledger below
         * the fold. Type-only head; the capability rows themselves
         * are the composition. The plate component stays exported
         * in the public kit — only this seat is removed. */}

        <ArticleSection n="01" title="ما يعمل اليوم" id="cap-live">
          <ol className="p369-cap-list">
            {LIVE_CAPABILITIES.map((cap, i) => (
              <li key={cap} className="p369-cap-row">
                <span className="p369-cap-lead ulara-break" aria-hidden><Glyph name={CAP_ICONS[i % CAP_ICONS.length] ?? 'check'} size={17} /></span>
                <span className="p369-cap-text ulara-break">{cap}</span>
                <span className="p369-cap-check" aria-hidden><Glyph name="check" size={16} /></span>
              </li>
            ))}
          </ol>
          <p className="p369-cap-foot"><bdi dir="ltr">[{String(LIVE_COUNT).padStart(2, '0')}]</bdi> قدرات تعمل الآن · المصدر: حالة الميزات في النظام</p>
        </ArticleSection>

        <ArticleSection n="02" title="تجريبي وقيد التطوير" id="cap-next">
          <p>
            الحالات أدناه من النظام كما هو اليوم: ما يعمل، وما هو تجريبي، وما هو قيد
            التطوير.
          </p>
          <ul className="p369-status">
            {VISION_STATUS.map((s) => (
              <li key={s.k} className="p369-status-row" data-live={s.live || undefined}>
                <span className="p369-status-k ulara-break">
                  <Glyph name={s.live ? 'check' : 'clock'} size={14} /> {s.k}
                </span>
                <span className="p369-status-v ulara-break">{s.v}</span>
                <span className="p369-status-tag ulara-break" data-live={s.live || undefined}>
                  {s.live ? 'يعمل الآن' : 'تجريبي/قيد التطوير'}
                </span>
              </li>
            ))}
          </ul>
        </ArticleSection>

        <ArticleSection n="03" title={<KineticHeading>مساحة العمل، <Em>وكلياتك</Em> تُبنى بعد انضمامك</KineticHeading>} id="cap-demo">
          <p>بياناتها عيّنة ولا تشبه جامعة؛ والبنية الكاملة تُبنى من بيانات مؤسستك.</p>
          <dl className="p369-rail" aria-label="بيانات السجلّ">
            <div className="p369-rail-row">
              <dt className="p369-rail-label ulara-break">السجلّ</dt>
              <dd className="p369-rail-value ulara-break">مساحة عمل أُلارا</dd>
            </div>
            <div className="p369-rail-row">
              <dt className="p369-rail-label ulara-break">الكليات</dt>
              <dd className="p369-rail-value ulara-break">
                <span className="lg-mono" dir="ltr">3</span> للعرض: علوم الحاسوب، الهندسة، إدارة الأعمال
              </dd>
            </div>
            <div className="p369-rail-row">
              <dt className="p369-rail-label ulara-break">الحالة</dt>
              <dd className="p369-rail-value ulara-break">عيّنة</dd>
            </div>
          </dl>
          <Callout icon="info" title="بيانات للعرض، لا أكثر">
            <p>
              بيانات العرض تخصّ «مساحة عمل أُلارا» — عيّنات توضيحية اصطناعية بالكامل، لا جامعة
              ولا انتماء. أُلارا منصّة مستقلّة متعددة المستأجرين لا تنتمي إلى أيّ مؤسّسة تعليمية ولا
              تمثّلها.
            </p>
          </Callout>
        </ArticleSection>
      </div>
    </PublicShell>
  );
}
