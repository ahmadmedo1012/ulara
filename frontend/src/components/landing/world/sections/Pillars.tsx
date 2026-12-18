/**
 * Pillars — r405 W3 «three desks with live evidence».
 *
 * r404 shipped a 9-slot bento: three pillar statements in wide cells
 * plus five small demo tiles. The hostile-eye pass read it as «three
 * cramped cards and an orphaned half-band of leftovers» — the demos
 * lived apart from the words they prove, and the grid read as two
 * different bands. The r405 composition is one idea:
 *
 * · THREE equal cards — one per audience (الطالب · الحرم · الإدارة).
 *   Each card carries its own EMBEDDED live demo (the fixtures that
 *   used to float in separate tiles): the mastery ring beside the
 *   lecture rail, the day schedule rows, the faculty stat block.
 *   No orphaned tiles, no empty cells, three DISTINCT compositions.
 * · a closing type strip carries the «عربية أولًا» statement and the
 *   band's one quiet disclosure («عيّنة»).
 * · the hover grammar is unchanged: fine pointers get the amber
 *   spotlight + 4px lift (r404 sheets), coarse pointers and reduced
 *   motion get the still composition; the links are real routes.
 *
 * Contracts kept: section id="pillars", h2 id="w2-pillars-title", the
 * three quiet links, zero auth routes here.
 */
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { usePointerVars } from '../life/hooks';
import {
  arDigits,
  arPct,
  PREVIEW_ADMIN,
  PREVIEW_COURSE,
  PREVIEW_EXAM,
  PREVIEW_STUDENT,
} from '../preview/preview-data';
import '../../../../styles/public/public-bento.css';
import '../../../../styles/landing/landing-bento.css';
import '../../../../styles/landing/stage2-artdir.css';
/* r420 P3 — the pillars become the horizontal gallery: pinned +
   scrubbed on desktop fine pointers, snap-swipe on phones
   (landing-stage-chapters.css §2–3). */
import '../../../../styles/landing/landing-stage-chapters.css';
import { useEffect, useRef } from 'react';
import { gsap, stageMatchMedia } from '../../../../lib/motion/stage';
import '../../../../styles/landing/landing-gallery-r422.css';
import '../../../../styles/landing/landing-rhythm-r422.css';
/* r424 L1 — the pinned ink-stage chapter (dark stage, centred window). */
import '../../../../styles/landing/landing-pillars-r424.css';

interface Pillar {
  kind: 0 | 1 | 2 | 3 | 4;
  kicker: string;
  claim: string;
  body: string;
  link: { to: string; label: string };
}

/* r422 W1 — the gallery is FIVE screens now (the three desks joined by
   the document viewer and the exam shell), each one a composed screen
   with a one-line caption, sliding under a scroll-linked progress rail. */
const PILLARS: readonly Pillar[] = [
  {
    kind: 0,
    kicker: 'الطالب',
    claim: 'دراسة الطالب في مسارٍ مرئي',
    body: 'المقررات والواجبات والاختبارات تجتمع في مسار إتقانٍ لكل مقرر.',
    link: { to: ROUTES.capabilities, label: 'استعرض المزايا' },
  },
  {
    kind: 1,
    kicker: 'بيئة العمل الرقمية',
    claim: 'أدوات الجامعة في لوحةٍ واحدة',
    body: 'الجداول والحضور والمختبرات والإعلانات تعمل كنظامٍ واحد متصل.',
    link: { to: '/campus', label: 'جرّب المنصّة' },
  },
  {
    kind: 3,
    kicker: 'المكتبة والمستندات',
    claim: 'كل مادة دراسية، مقروءة إلى آخر سطر',
    body: 'المحاضرات والملفات تُقرأ داخل المنصّة مع علاماتك وتقدّم قرائك.',
    link: { to: ROUTES.capabilities, label: 'اطّلع على العارض' },
  },
  {
    kind: 4,
    kicker: 'الاختبارات',
    claim: 'اختبار هادئ، من السؤال الأول إلى النتيجة',
    body: 'مؤقّت واضح، تنقّل بين الأسئلة، وحفظ تلقائي في كل خطوة.',
    link: { to: ROUTES.capabilities, label: 'جرّب بيئة الاختبار' },
  },
  {
    kind: 2,
    kicker: 'الإدارة والجودة',
    claim: 'أرقامٌ حقيقية تقود القرار',
    body: 'تقارير الحضور والأداء تُبنى من بيانات المنصّة نفسها.',
    link: { to: '/about', label: 'عن المنصّة' },
  },
] as const;

/* ── the three live demos (fixture data, one quiet «عيّنة» flag each) ── */

/** the mastery rail: the ring + the lecture stations of one course */
function DemoMastery() {
  const c = PREVIEW_COURSE;
  return (
    <div className="r5-demo" aria-hidden="true">
      <span className="r5-demo-flag">عيّنة</span>
      <div className="r5-demo-ring">
        <svg viewBox="0 0 72 72" className="r5-demo-ring-svg">
          <circle className="r5-demo-ring-track" cx="36" cy="36" r="30" />
          <circle
            className="r5-demo-ring-val"
            cx="36" cy="36" r="30" pathLength={100}
            strokeDasharray={`${c.progressPct} 100`}
            transform="rotate(-90 36 36)"
          />
        </svg>
        <b><bdi>{arPct(c.progressPct)}</bdi></b>
      </div>
      <ol className="r5-demo-lects">
        {c.lectures.slice(0, 3).map((l) => (
          <li key={l.n} data-done={l.done || undefined} data-current={l.current || undefined}>
            <i />
            <span>{l.title}</span>
            <em><bdi>{arDigits(l.minutes)}</bdi> د</em>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** the day: today's classes and the next due assignment */
function DemoDay() {
  const s = PREVIEW_STUDENT;
  return (
    <div className="r5-demo" aria-hidden="true">
      <span className="r5-demo-flag">عيّنة</span>
      <div className="r5-demo-rows">
        {s.today.map((c) => (
          <div className="r5-demo-row" key={c.code}>
            <i data-next={c.tomorrow ? 'next' : undefined} />
            <div>
              <b>{c.course}</b>
              <span><bdi>{c.time}</bdi> · {c.room}</span>
            </div>
          </div>
        ))}
        <div className="r5-demo-row r5-demo-row--task">
          <i data-todo="true" />
          <div>
            <b>{s.assignment.title}</b>
            <span>بعد <bdi>{arDigits(s.assignment.dueInDays)}</bdi> أيام</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** the faculty block: three real stats + the term bars */
function DemoFaculty() {
  return (
    <div className="r5-demo r5-demo--stats" aria-hidden="true">
      <span className="r5-demo-flag">عيّنة</span>
      <div className="r5-demo-nums">
        {PREVIEW_ADMIN.stats.slice(0, 3).map((s) => (
          <span key={s.label}>
            <b><bdi>{arDigits(s.value)}</bdi></b>
            {s.label}
          </span>
        ))}
      </div>
      <div className="r5-demo-bars">
        <i style={{ inlineSize: `${PREVIEW_STUDENT.kpi.attendancePct}%` }} data-tone="ok" />
        <i style={{ inlineSize: `${PREVIEW_COURSE.progressPct}%` }} />
        <i style={{ inlineSize: '74%' }} />
      </div>
    </div>
  );
}

/* ── r422 W1 · the two new screens ───────────────────────────────── */

/** the document viewer: a real lecture file as the product renders it —
 *  reading hairline, page, highlights, the annotations rail */
function DemoDocs() {
  const c = PREVIEW_COURSE;
  return (
    <div className="r5-demo r5-demo--docs" aria-hidden="true">
      <span className="r5-demo-flag">عيّنة</span>
      <div className="r5-docs-top">
        <b>{c.title}</b>
        <span>المحاضرة {arDigits(3)} · ملف المحاضرة</span>
        <i className="r5-docs-hairline"><i style={{ inlineSize: '38%' }} /></i>
      </div>
      <div className="r5-docs-page">
        <i className="r5-docs-line" data-w="82" />
        <i className="r5-docs-line" data-w="96" />
        <i className="r5-docs-line" data-w="64" />
        <i className="r5-docs-line r5-docs-line--hl" data-w="72" />
        <i className="r5-docs-line" data-w="90" />
        <i className="r5-docs-line" data-w="58" />
      </div>
      <div className="r5-docs-side">
        <b>علاماتك</b>
        <span>«حالة الدراسة» — مراجعة قبل الاختبار</span>
        <span>الصفحة {arDigits(7)} من {arDigits(18)}</span>
      </div>
    </div>
  );
}

/** the exam shell: the calm focused room — timer chip, navigator,
 *  one question with its options (fixture data only) */
function DemoExam() {
  const ex = PREVIEW_EXAM;
  const q = ex.question;
  return (
    <div className="r5-demo r5-demo--exam" aria-hidden="true">
      <span className="r5-demo-flag">عيّنة</span>
      <div className="r5-exam-top">
        <b>{ex.title}</b>
        <span className="r5-exam-timer">مؤقّت · <bdi>45:12</bdi></span>
      </div>
      <div className="r5-exam-nav" data-n={q.of}>
        {Array.from({ length: q.of }).map((_, i) => (
          <i key={i} data-state={i + 1 === q.n ? 'now' : i + 1 < q.n ? 'done' : 'todo'} />
        ))}
      </div>
      <p className="r5-exam-q">{q.text}</p>
      <div className="r5-exam-opts">
        {q.options.slice(0, 3).map((o, i) => (
          <span key={o} data-state={i === 1 ? 'picked' : 'idle'}>
            <i>{['أ', 'ب', 'ج'][i]}</i>
            {o}
          </span>
        ))}
      </div>
    </div>
  );
}

const DEMOS: Record<Pillar['kind'], () => JSX.Element> = {
  0: DemoMastery,
  1: DemoDay,
  2: DemoFaculty,
  3: DemoDocs,
  4: DemoExam,
};

export default function Pillars() {
  /* the cursor spotlight: --mx/--my per card (fine pointers only, one
     rAF-gated listener each; RM/coarse never write) */
  const refs = [
    usePointerVars<HTMLDivElement>(),
    usePointerVars<HTMLDivElement>(),
    usePointerVars<HTMLDivElement>(),
    usePointerVars<HTMLDivElement>(),
    usePointerVars<HTMLDivElement>(),
  ];
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  /* the scroll-linked progress rail (desktop): the fill tracks the same
     scrub that slides the track; the counter is a pure DOM write */
  const fillRef = useRef<HTMLElement>(null);
  const countRef = useRef<HTMLElement>(null);

  /* r420 P3 → r422 W1 → r442 — desktop: the section pins and the screen
     track scrubs sideways (RTL: content extends to the left, so x travels
     positive); the rail fill and the 01–05 counter ride the same
     progress. r442: each screen centres in the lane (the CSS pads the
     track by half the free lane), the stage masks both edges, the scrub
     SNAPS to each card, and only the active screen is at full presence —
     no mid-word clipping, one choreographed move per step. Phones/RM
     keep the static/snap composition. */
  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!section || !track || !stage) return undefined;
    return stageMatchMedia(({ isDesktop }) => {
      if (!isDesktop) return;
      const slots = [...track.querySelectorAll<HTMLElement>('.r5-card-slot')];
      const n = slots.length;
      let lastIdx = -1;
      const setActive = (idx: number) => {
        if (idx === lastIdx) return;
        lastIdx = idx;
        slots.forEach((el, i) => {
          const on = i === idx ? 'true' : 'false';
          if (el.dataset.active !== on) el.dataset.active = on;
        });
      };
      const dist = () => Math.max(0, track.scrollWidth - stage.clientWidth);
      setActive(0);
      const tween = gsap.to(track, {
        x: () => dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.max(1, dist())}`,
          pin: true,
          pinType: 'transform',
          scrub: 0.4,
          snap: {
            snapTo: 1 / Math.max(1, n - 1),
            duration: { min: 0.15, max: 0.45 },
            delay: 0.04,
            ease: 'power2.inOut',
          },
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const idx = Math.min(n - 1, Math.max(0, Math.round(self.progress * (n - 1))));
            setActive(idx);
            if (fillRef.current) {
              fillRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
            }
            if (countRef.current) {
              const next = String(1 + idx).padStart(2, '0');
              if (countRef.current.textContent !== next) countRef.current.textContent = next;
            }
          },
        },
      });
      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        slots.forEach((el) => { delete el.dataset.active; });
      };
    });
  }, []);

  return (
    <section className="w2-pillars r4-bento r5-pillars" id="pillars" aria-labelledby="w2-pillars-title" ref={sectionRef}>
      <div className="w2-section-head r5-head" data-w2-reveal>
        <div>
          <h2 className="w2-section-title" id="w2-pillars-title">ما تتغيّره أُلارا</h2>
          <p className="w2-section-lede">
            خمس شاشات من المنصّة نفسها، تنزلق أمامك: لكل جهة شاشتُها، ولكل شاشة سطرٌ واحد.
          </p>
        </div>
        {/* the progress rail: counter + hairline, ride the scrub */}
        <div className="r5-rail" aria-hidden="true">
          <span className="r5-rail-count"><b ref={countRef}>01</b><i dir="ltr">/ {String(PILLARS.length).padStart(2, '0')}</i></span>
          <span className="r5-rail-line"><i ref={fillRef} /></span>
        </div>
      </div>
      {/* r4-bento-grid class kept for the atlas anchor (the capture tools
          target it across the redesign) */}
      <div className="r5-stage" ref={stageRef}>
        <div className="r4-bento-grid r5-pillars-grid" ref={trackRef}>
          {PILLARS.map((p, i) => {
            const Demo = DEMOS[p.kind];
            return (
              <div key={p.kicker} className="r4-tile-slot r5-card-slot" data-active={i === 0 ? 'true' : undefined} ref={refs[i] as React.RefObject<HTMLDivElement>}>
              <article className="r4-tile r5-card r5-screen" data-w2-reveal data-w2-delay={String(Math.min(i, 3))}>
                {/* the screen chrome: the same window voice as the chapter
                    above — dots + the screen's name */}
                <div className="r5-scr-bar" aria-hidden="true">
                  <span className="r5-scr-dots"><i /><i /><i /></span>
                  <span>{p.kicker}</span>
                </div>
                <div className="r5-screen-body">
                  <Demo />
                </div>
                <div className="r5-screen-caption">
                  <p className="r5-card-kicker">
                    {/* the role shape: the same peach/sky/lilac language the
                        story tabs speak — one role, one color, across bands
                        (pinned by tests/unit/r369-icons.test.ts) */}
                    <i className="r5-card-role" data-kind={p.kind} aria-hidden="true" />
                    {p.kicker}
                  </p>
                  <h3 className="r5-card-claim">{p.claim}</h3>
                  <p className="r5-card-body">{p.body}</p>
                  <Link to={p.link.to} className="w2-quiet-link r5-card-link">
                    {p.link.label}
                    <span aria-hidden="true"> ←</span>
                  </Link>
                </div>
              </article>
            </div>
          );
        })}
        </div>
      </div>
      {/* the closing type strip: one statement, one honest disclosure */}
      <div className="r5-type-strip" data-w2-reveal>
        <b className="r5-type-word">أُلارا<i>.</i></b>
        <span className="r5-type-cap">عربية أولًا: من الواجهة إلى الشهادة.</span>
      </div>
    </section>
  );
}
