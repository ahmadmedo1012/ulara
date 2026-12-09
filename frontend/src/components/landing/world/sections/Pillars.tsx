/**
 * Pillars — r404 W3 «the bento».
 *
 * Before: three equal cards in a row — honest but flat. After: a bento
 * of eight differently-sized tiles (three pillar statements still own
 * the wide cells with their real quiet links; the small cells carry
 * tiny live micro-demos built from the SAME hermetic preview fixtures
 * as the story band — mastery ring, tomorrow's schedule, the grading
 * chips, the institution stats, and a type specimen for «عربية أولًا»).
 * Fine pointers get a cursor-following amber spotlight per tile
 * (--mx/--my through usePointerVars, one radial-gradient, no listeners
 * per-tile); hover lifts 4px. RM/coarse: no spotlight, no lift — the
 * composition is the same.
 *
 * Contracts kept: section id="pillars", h2 id="w2-pillars-title", the
 * three quiet links to routes that exist, zero auth routes here.
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { PillarArt } from '../worldArt';
import { usePointerVars } from '../life/hooks';
import {
  arDigits,
  arPct,
  PREVIEW_ADMIN,
  PREVIEW_COURSE,
  PREVIEW_GRADING,
  PREVIEW_STUDENT,
} from '../preview/preview-data';
import '../../../../styles/r404/public-bento.css';

const PILLARS = [
  {
    kind: 0 as const,
    question: 'كيف يتعلّم الطالب؟',
    claim: 'تعلّمٌ منظّم، لا فوضى ملفات',
    body: 'المقررات والمحاضرات والواجبات والاختبارات في مسار واحد متسلسل، مع تقدّمٍ مرئي لكل مقرر وتنبيهات هادئة قبل الاستحقاق — لا ملفات مبعثرة ولا مجموعات مراسلة.',
    link: { to: ROUTES.capabilities, label: 'استعرض المزايا' },
  },
  {
    kind: 1 as const,
    question: 'كيف تُدار الكلية؟',
    claim: 'حرم جامعيّ في لوحةٍ واحدة',
    body: 'الجداول والحضور والمختبرات والمكتبة والإعلانات تعمل كنظامٍ واحد متصل بالتقويم الأكاديمي، فتصل المعلومة إلى الطالب والمدرّس في وقتها دون وسطاء.',
    link: { to: '/campus', label: 'تجوّل في الحرم' },
  },
  {
    kind: 2 as const,
    question: 'كيف تطمئن الإدارة؟',
    claim: 'وضوحٌ يقوم على أرقامٍ حقيقية',
    body: 'تقارير الحضور والأداء وجودة الاختبارات تُبنى من بيانات المنصّة نفسها، بصلاحيات دقيقة لكل دور — من الإدارة إلى المالك إلى ضمان الجودة.',
    link: { to: '/about', label: 'تعرّف على المنصّة' },
  },
] as const;

function PillarTile({ p, delay }: { p: (typeof PILLARS)[number]; delay: number }) {
  return (
    <article className="r4-tile r4-tile--pillar" data-w2-reveal data-w2-delay={String(delay)}>
      <div className="r4-tile-art" aria-hidden="true">
        <PillarArt kind={p.kind} />
      </div>
      <p className="w2-pillar-question">{p.question}</p>
      <h3 className="w2-pillar-claim">{p.claim}</h3>
      <p className="w2-pillar-body">{p.body}</p>
      <Link to={p.link.to} className="w2-quiet-link">
        {p.link.label}
        <span aria-hidden="true"> ←</span>
      </Link>
    </article>
  );
}

/* tiny live micro-demos — decorative, aria-hidden, fixture-fed */
function DemoRing() {
  return (
    <article className="r4-tile r4-tile--demo r4-tile--ring" data-w2-reveal aria-hidden="true">
      <span className="r4-tile-tag">مسار الإتقان</span>
      <svg viewBox="0 0 72 72" className="r4-tile-ring">
        <circle className="r4-tile-ring-track" cx="36" cy="36" r="30" />
        <circle
          className="r4-tile-ring-val"
          cx="36" cy="36" r="30" pathLength={100}
          strokeDasharray={`${PREVIEW_COURSE.progressPct} 100`}
          transform="rotate(-90 36 36)"
        />
      </svg>
      <b><bdi>{arPct(PREVIEW_COURSE.progressPct)}</bdi></b>
      <span className="r4-tile-cap">تقدّم {PREVIEW_COURSE.title}</span>
    </article>
  );
}

function DemoSchedule() {
  const t = PREVIEW_STUDENT.today;
  return (
    <article className="r4-tile r4-tile--demo r4-tile--sched" data-w2-reveal data-w2-delay="1" aria-hidden="true">
      <span className="r4-tile-tag">جدول اليوم</span>
      <div className="r4-tile-rows">
        {t.map((c) => (
          <div className="r4-tile-row" key={c.code}>
            <i data-dot={c.tomorrow ? 'next' : 'ok'} />
            <div>
              <b>{c.course}</b>
              <span><bdi>{c.time}</bdi> · {c.room}</span>
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

function DemoGrades() {
  return (
    <article className="r4-tile r4-tile--demo r4-tile--grades" data-w2-reveal aria-hidden="true">
      <span className="r4-tile-tag">التصحيح</span>
      <div className="r4-tile-chips">
        {PREVIEW_GRADING.rows.map((r) => (
          <span className="r4-tile-chip" key={r.id} data-state={r.status}>
            {r.student.split(' ')[0]} · <bdi>{arDigits(r.grade)}</bdi>
          </span>
        ))}
      </div>
      <span className="r4-tile-cap">تصحيح تلقائي للموضوعي</span>
    </article>
  );
}

function DemoReports() {
  return (
    <article className="r4-tile r4-tile--demo r4-tile--reports" data-w2-reveal data-w2-delay="1" aria-hidden="true">
      <span className="r4-tile-tag">تقارير الفصل</span>
      <div className="r4-tile-bars">
        <i style={{ inlineSize: `${PREVIEW_STUDENT.kpi.attendancePct}%` }} data-tone="ok" />
        <i style={{ inlineSize: `${PREVIEW_COURSE.progressPct}%` }} />
        <i style={{ inlineSize: '74%' }} />
      </div>
      <span className="r4-tile-cap">حضور · <bdi>{arPct(PREVIEW_STUDENT.kpi.attendancePct)}</bdi></span>
    </article>
  );
}

function DemoStats() {
  return (
    <article className="r4-tile r4-tile--demo r4-tile--stats" data-w2-reveal data-w2-delay="1" aria-hidden="true">
      <span className="r4-tile-tag">الفصل الأكاديمي</span>
      <div className="r4-tile-nums">
        {PREVIEW_ADMIN.stats.slice(0, 3).map((s) => (
          <span key={s.label}><b><bdi>{arDigits(s.value)}</bdi></b>{s.label}</span>
        ))}
      </div>
    </article>
  );
}

function DemoType() {
  return (
    <article className="r4-tile r4-tile--demo r4-tile--type" data-w2-reveal aria-hidden="true">
      <b className="r4-tile-word">أُلارا<i>.</i></b>
      <span className="r4-tile-cap">عربية أولًا — من الواجهة إلى الشهادة</span>
    </article>
  );
}

export default function Pillars() {
  /* the cursor spotlight: --mx/--my per slot (fine pointers only, one
     rAF-gated listener each; RM/coarse never writes — the static
     composition stays) */
  const t0 = usePointerVars<HTMLElement>();
  const t1 = usePointerVars<HTMLElement>();
  const t2 = usePointerVars<HTMLElement>();
  const t3 = usePointerVars<HTMLElement>();
  const t4 = usePointerVars<HTMLElement>();
  const t5 = usePointerVars<HTMLElement>();
  const t6 = usePointerVars<HTMLElement>();
  const t7 = usePointerVars<HTMLElement>();
  const t8 = usePointerVars<HTMLElement>();
  const refs = [t0, t1, t2, t3, t4, t5, t6, t7, t8];
  const cells = [
    { node: <PillarTile p={PILLARS[0]!} delay={0} />, key: 'p0', span: true },
    { node: <DemoRing />, key: 'ring', span: false },
    { node: <DemoSchedule />, key: 'sched', span: false },
    { node: <DemoGrades />, key: 'grades', span: false },
    { node: <DemoReports />, key: 'reports', span: false },
    { node: <PillarTile p={PILLARS[1]!} delay={0} />, key: 'p1', span: true },
    { node: <PillarTile p={PILLARS[2]!} delay={0} />, key: 'p2', span: true },
    { node: <DemoStats />, key: 'stats', span: false },
    { node: <DemoType />, key: 'type', span: false },
  ];

  return (
    <section className="w2-pillars r4-bento" id="pillars" aria-labelledby="w2-pillars-title">
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-pillars-title">ثلاثة أعمدة تحمل أُلارا</h2>
        <p className="w2-section-lede">
          الطالب والمدرّس والإدارة — ثلاث وجهات لنظامٍ واحد. مرّر فوق البلاطات لتشاهد ملامح النظام — القيم الظاهرة فيها بيانات تجريبية من بيئة العرض.
        </p>
      </div>
      <div className="w2-pillars-grid r4-bento-grid">
        {cells.map((c, i) => (
          <div
            key={c.key}
            className={`r4-tile-slot${c.span ? ' r4-tile-slot--w2' : ''}`}
            ref={refs[i] as React.RefObject<HTMLDivElement>}
          >
            {c.node}
          </div>
        ))}
      </div>
    </section>
  );
}
