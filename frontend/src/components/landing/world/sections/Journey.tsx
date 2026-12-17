/**
 * Journey — r405 W2 «قبل أُلارا، وبعدها» the pinned storytelling band.
 *
 * r404 built the pin, the role tabs and the scrub engine (--p drives
 * everything through CSS calc). What the hostile-eye pass found was
 * the REST state: four ghost chips on an almost-empty card — the
 * emptiest area of the page. The r405 rebuild:
 *
 * · the clutter is now a real desk: ELEVEN tilted, overlapping notes
 *   per chapter, each a concrete academic friction someone actually
 *   lives (a missed deadline, a weak topic found the night before an
 *   exam, a grading backlog) — fully legible at rest;
 * · the scrub is unmistakable and two-phase: the notes STRAIGHTEN and
 *   ALIGN through the first half of the travel, then hand the stage to
 *   the role's real product skin as it rises (visibility from p>0.2 —
 *   a ghost-faint text layer is a contrast lie);
 * · every claim is a real feature name verified in the codebase:
 *   مسار الإتقان (MasteryPathMap, عشرون محطة), المصفوفة التعليمية
 *   (MatrixPage «المصفوفة حسب المقرّر»), لوحة الجودة (QualityPages),
 *   التصحيح التلقائي للموضوعي, بحوث الطلاب (teacher research);
 * · phones get the stacked variant: the notes as a labelled «قبل»
 *   strip above the product skin (the same before → after, un-pinned);
 *   reduced motion and no-JS see the resolved end state.
 *
 * Contracts kept (tests/unit/landing-funnel.test.tsx): the section
 * keeps id="journey", the `.w2-journey-cta` register door — ONE
 * primary «أنشئ حسابك» → ROUTES.authRegister, zero other auth routes.
 */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { reducedMotion } from '../../../../lib/life/life';
import { SeamArt } from '../worldArt';
import {
  arDigits,
  arPct,
  PREVIEW_ADMIN,
  PREVIEW_COURSE,
  PREVIEW_GRADING,
  PREVIEW_STUDENT,
} from '../preview/preview-data';
import '../../../../styles/public/public-story.css';
import '../../../../styles/landing/landing-story.css';
import '../../../../styles/landing/landing-story-r422.css';
import '../../../../styles/landing/stage2-artdir.css';

interface Chapter {
  id: 'student' | 'teacher' | 'admin';
  tab: string;
  kicker: string;
  title: string;
  body: string;
  points: readonly string[];
  problems: readonly string[];
}

const CHAPTERS: readonly Chapter[] = [
  {
    id: 'student',
    tab: 'طالب',
    kicker: 'الدور الأول · الطالب',
    title: 'من أوراقٍ متفرقة إلى مسار إتقان.',
    body: 'المقررات والواجبات والاختبارات تُرتَّب في مسارٍ واحد لكل فصل، والمصفوفة التعليمية تعرض تقدّمك في كل مقرر، وتنبيهٌ يسبق كل استحقاق موعده.',
    points: [
      'مسار الإتقان: عشرون محطة لكل مقرر',
      'المصفوفة التعليمية تجمع تقدّمك حسب المقرر',
      'الواجبات والاختبارات داخل المقرر نفسه',
    ],
    problems: [
      'استحقاق فات موعده',
      'موضوع ضعيف اكتُشف ليلة الاختبار',
      'الجدول صورة في مجموعة',
      'الواجب في ملف لا يُفتح',
      'نتيجة متأخرة بلا موعد',
      'محاضرة في رابط وأخرى في قرص',
      'تنبيه وصل بعد فوات الوقت',
      'مراجعة الاختبار في ساعة مكتب',
      'المحاضرات مبدّدة بين تطبيقات',
      'تقدّمك موزّع بلا ملف',
      'الفصل ينتهي ولا حصيلة',
    ],
  },
  {
    id: 'teacher',
    tab: 'أستاذ',
    kicker: 'الدور الثاني · الأستاذ',
    title: 'من كومة تصحيح إلى لوحة متابعة.',
    body: 'الاختبارات الموضوعية تُصحَّح تلقائيًا، ودرجات كل شعبة تجتمع في جدول واحد، ومراجعة بحوث الطلاب تسير في مسارٍ معلَّم من الاستلام إلى التسليم.',
    points: [
      'تصحيح تلقائي للاختبارات الموضوعية',
      'درجات كل شعبة في جدول واحد',
      'مراجعة بحوث الطلاب في مسارٍ معلَّم',
    ],
    problems: [
      'أوراق بانتظار التصحيح منذ أسبوع',
      'درجات على أوراق سائبة',
      'إتقان كل طالب؟ لا أحد يعلم',
      'كشوف الحضور ورقية',
      'إرسال واجب عبر رسالة خاصة',
      'أسئلة الاختبار في ملفات متفرقة',
      'توزيع الدرجات بحساب يدوي',
      'بحث طالب بلا مسار مراجعة',
      'إحصاء الشعبة يُبنى بالعين',
      'مراجعة نهاية الفصل تتأخر شهرًا',
      'إعلان يصل نصف الطلاب',
    ],
  },
  {
    id: 'admin',
    tab: 'مؤسسة',
    kicker: 'الدور الثالث · المؤسسة',
    title: 'من تقارير متأخرة إلى لوحة أرقام حاضرة.',
    body: 'لوحة الجودة تُبنى من بيانات المنصّة نفسها: الحضور والأداء وسير العملية التعليمية، بصلاحيةٍ دقيقة لكل دور من الإدارة إلى الجودة.',
    points: [
      'لوحة الجودة: رؤية مباشرة لسير العملية التعليمية',
      'صلاحيات محددة لكل دور',
      'تقارير تُبنى من بيانات المنصّة نفسها',
    ],
    problems: [
      'تقرير الحضور متأخر أسبوعين',
      'أرقام متعارضة بين إدارتين',
      'من يملك الصلاحية؟ لا أحد يعلم',
      'مؤشرات الجودة بلا لوحة',
      'جودة الاختبارات تُقاس بالانطباع',
      'تعميم يصل متأخرًا للشعب',
      'قرار بلا رقم يستند إليه',
      'القبول والتسجيل في ملفات متفرقة',
      'مراجعة المناهج بلا سجل',
      'خطة تطوير على الورق',
      'اجتماع لأجل رقمٍ يستغرق دقيقة',
    ],
  },
] as const;

/* ── the real product skins (preview fixtures, honest and labelled) ── */

function SkinBar({ title }: { title: string }) {
  return (
    <div className="w2-skin-bar" aria-hidden="true">
      <i /><i /><i />
      <span>{title}</span>
    </div>
  );
}

function SkinStudent() {
  const c = PREVIEW_COURSE;
  const s = PREVIEW_STUDENT;
  const t0 = s.today[0];
  if (!t0) return null;
  return (
    <div className="w2-skin" data-skin="student">
      <SkinBar title={`مسار الإتقان · ${c.title}`} />
      <div className="w2-skin-grid">
        <div className="w2-skin-ring">
          <svg viewBox="0 0 72 72" aria-hidden="true">
            <circle className="w2-skin-ring-track" cx="36" cy="36" r="30" />
            <circle
              className="w2-skin-ring-val"
              cx="36" cy="36" r="30" pathLength={100}
              strokeDasharray={`${c.progressPct} 100`}
              transform="rotate(-90 36 36)"
            />
          </svg>
          <b className="w2-skin-ring-pct"><bdi>{arPct(c.progressPct)}</bdi></b>
          <span className="w2-skin-ring-cap">تقدّم المقرر</span>
        </div>
        <ol className="w2-skin-lects">
          {c.lectures.map((l) => (
            <li key={l.n} data-done={l.done || undefined} data-current={l.current || undefined}>
              <span className="w2-skin-dot" aria-hidden="true" />
              <span className="w2-skin-lect-t">{l.title}</span>
              <span className="w2-skin-min"><bdi>{arDigits(l.minutes)}</bdi> د</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="w2-skin-chips">
        <span className="w2-skin-chip">{t0.course} · <bdi>{t0.time}</bdi></span>
        <span className="w2-skin-chip">{s.assignment.title} · بعد <bdi>{arDigits(s.assignment.dueInDays)}</bdi> أيام</span>
        <span className="w2-skin-chip">حضور · <bdi>{arPct(s.kpi.attendancePct)}</bdi></span>
        <span className="w2-skin-chip">ترتيبك بين الدفعة · <bdi>{arDigits(s.kpi.rank)}</bdi> من <bdi>{arDigits(s.kpi.cohort)}</bdi></span>
      </div>
    </div>
  );
}

function SkinTeacher() {
  return (
    <div className="w2-skin" data-skin="teacher">
      <SkinBar title={`التصحيح · ${PREVIEW_GRADING.course}`} />
      <ul className="w2-skin-rows">
        {PREVIEW_GRADING.rows.map((r) => (
          <li key={r.id} data-status={r.status}>
            <b>{r.student}</b>
            <span className="w2-skin-id"><bdi>{r.id}</bdi></span>
            <span className="w2-skin-grade"><bdi>{arDigits(r.grade)} / {arDigits(r.of)}</bdi></span>
            <span className="w2-skin-state">{r.status === 'published' ? 'منشورة' : 'بانتظار المراجعة'}</span>
          </li>
        ))}
      </ul>
      <div className="w2-skin-chips">
        <span className="w2-skin-chip">تصحيح تلقائي للموضوعي</span>
        <span className="w2-skin-chip">تغذية راجعة تصل الطالب بهدوء</span>
      </div>
    </div>
  );
}

function SkinAdmin() {
  return (
    <div className="w2-skin" data-skin="admin">
      <SkinBar title={`لوحة الجودة · ${PREVIEW_ADMIN.faculty}`} />
      <div className="w2-skin-stats">
        {PREVIEW_ADMIN.stats.map((s) => (
          <div className="w2-skin-stat" key={s.label}>
            <b><bdi>{arDigits(s.value)}</bdi></b>
            <span>{s.label}</span>
          </div>
        ))}
      </div>
      <div className="w2-skin-bars" aria-hidden="true">
        <i style={{ inlineSize: `${PREVIEW_STUDENT.kpi.attendancePct}%` }} data-tone="ok" />
        <i style={{ inlineSize: `${PREVIEW_COURSE.progressPct}%` }} />
        <i style={{ inlineSize: '74%' }} />
      </div>
      <div className="w2-skin-chips">
        <span className="w2-skin-chip">حضور · <bdi>{arPct(PREVIEW_STUDENT.kpi.attendancePct)}</bdi></span>
        <span className="w2-skin-chip">تقارير تُبنى من بيانات المنصّة نفسها</span>
      </div>
    </div>
  );
}

const SKINS: Record<Chapter['id'], () => JSX.Element | null> = {
  student: SkinStudent,
  teacher: SkinTeacher,
  admin: SkinAdmin,
};

/* r422 W1 — the desk becomes PAPER: every note carries the document
   type it actually is (a timetable, a grade sheet, an attendance
   slip…) — the clutter names itself, the way a real desk does. */
const DOC_TYPES = [
  'جدول الحصص',
  'كشف الدرجات',
  'ورقة الحضور',
  'إشعار إداري',
  'محاضرة مسجّلة',
  'تكليف واجب',
] as const;

export default function Journey() {
  const [role, setRole] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  /* pin-aware scrub: --p = 0 when the track's top reaches the viewport top,
     1 when its bottom reaches the viewport bottom. Below the travel
     threshold (phones, short tracks) it resolves to 1 — the clean end
     state; no-JS and reduced motion never write, so CSS defaults to 1. */
  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return undefined;
    if (reducedMotion()) {
      stage.style.setProperty('--p', '1');
      stage.dataset.p = 'live';
      return undefined;
    }
    let raf = 0;
    /* r440: the track's document band + height are cached and re-measured
       on resize / content-height change — the per-frame scroll calc reads
       only window.scrollY. Calling getBoundingClientRect() once per scroll
       frame forced a layout read every frame (measured: the top native
       cost of the landing scroll under 4× CPU throttle). */
    const geom = { top: 0, height: 0, vh: window.innerHeight || 1 };
    const measure = () => {
      const r = track.getBoundingClientRect();
      geom.top = r.top + window.scrollY;
      geom.height = r.height;
      geom.vh = window.innerHeight || 1;
    };
    /* the scroll position is cached in the scroll event, not read in rAF:
       the first window.scrollY read after Lenis's programmatic scrollTo was
       the hot line of the scroll frame (measured by position ticks, r440) */
    let lastY = window.scrollY;
    const calc = () => {
      raf = 0;
      const vh = geom.vh || 1;
      const travel = geom.height - vh;
      const p = travel > 60 ? Math.max(0, Math.min(1, -(geom.top - lastY) / travel)) : 1;
      stage.style.setProperty('--p', p.toFixed(3));
      /* r405: the skin EXISTS (visibility, not just opacity) from the
         first sixth of the scrub — a ghost-faint text layer at rest is
         a contrast lie, and the straightened notes carry the mid-scrub */
      const mode = p > 0.15 ? 'live' : 'rest';
      if (stage.dataset.p !== mode) stage.dataset.p = mode;
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(calc); };
    const onScroll = () => { lastY = window.scrollY; on(); };
    const onResize = () => { measure(); lastY = window.scrollY; on(); };
    measure();
    calc();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('load', onResize);
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      ro = new ResizeObserver(onResize);
      ro.observe(document.body);
    }
    document.fonts?.ready.then(onResize).catch(() => {});
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('load', onResize);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  /* role tabs swap the chapter through a View Transition when available */
  const swap = (i: number) => {
    if (i === role) return;
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!reducedMotion() && typeof d.startViewTransition === 'function') {
      d.startViewTransition(() => { flushSync(() => setRole(i)); });
    } else {
      setRole(i);
    }
  };

  const chapter = CHAPTERS[role] ?? CHAPTERS[0];
  if (!chapter) return null;
  const Skin = SKINS[chapter.id];

  return (
    <section className="w2-journey r4-story" id="journey" aria-labelledby="w2-journey-title">
      <div className="w2-sheet-seam" data-w2-reveal aria-hidden="true">
        <SeamArt />
      </div>
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-journey-title">قبل أُلارا، وبعدها.</h2>
        <p className="w2-section-lede">لكل دورٍ مكتبُه. مرّر لترى أوراقه تُرتَّب داخل شاشة واحدة منظمة.</p>
      </div>

      <div className="w2-story-tabs" role="group" aria-label="اختر الدور" data-w2-reveal>
        {CHAPTERS.map((ch, i) => (
          <button
            key={ch.id}
            type="button"
            className="w2-story-tab"
            data-on={i === role || undefined}
            aria-pressed={i === role}
            onClick={() => swap(i)}
          >
            <span className="w2-story-tab-ico" data-role={ch.id} aria-hidden="true" />
            {ch.tab}
          </button>
        ))}
      </div>

      <div className="w2-story-track" ref={trackRef}>
        <div className="w2-story-pin">
          <div className="w2-story-copy" data-w2-reveal>
            <p className="w2-story-kicker" key={`k-${chapter.id}`}>{chapter.kicker}</p>
            <h3 className="w2-story-title" key={`t-${chapter.id}`}>{chapter.title}</h3>
            <p className="w2-story-body" key={`b-${chapter.id}`}>{chapter.body}</p>
            <ul className="w2-story-points" key={`p-${chapter.id}`}>
              {chapter.points.map((pt) => (
                <li key={pt}>
                  <span className="w2-story-pt-dot" aria-hidden="true" />
                  {pt}
                </li>
              ))}
            </ul>
            <div className="w2-journey-cta">
              <Link to={ROUTES.authRegister} className="w2-btn w2-btn--primary w2-btn--lg">
                أنشئ حسابك
              </Link>
            </div>
          </div>

          <div className="w2-story-stage-wrap">
            {/* r422 W1 — the old peach/sky halo blobs are gone: the
                stage's light is now one warm amber wash + paper grain
                (see landing-story-r422.css), drawn from the desk itself */}
            <div className="w2-story-stage" ref={stageRef}>
              {/* r422 W1 — the stage's light and paper grain: a soft warm
                  glow behind the desk and a static turbulence grain over it
                  (both aria-hidden, both static under reduced motion). */}
              <span className="w2-story-light" aria-hidden="true" />
              <span className="w2-story-grain" aria-hidden="true" />
              {/* the desk: eleven tilted, overlapping problem notes that
                  straighten, align and hand the stage to the product */}
              <div className="w2-story-clutter" aria-hidden="true">
                <span className="w2-story-clutter-cap">قبل أُلارا</span>
                {chapter.problems.map((t, i) => (
                  <span className="w2-story-mess" data-m={i} data-depth={i % 3} key={t}>
                    <i className="w2-story-doc">{DOC_TYPES[i % DOC_TYPES.length]}</i>
                    {t}
                  </span>
                ))}
              </div>
              {/* the skin: the real product answer, risen by --p */}
              <div className="w2-story-skin">
                <Skin />
              </div>
              {/* r413 T1 — the story's two poles, named: the clutter is
                  «قبل أُلارا» and the risen product skin is «بعد أُلارا».
                  The after-chip fades in with the same --p the scrub
                  writes, so the resolution is legible at a glance and
                  the narrative reads without touching the tabs. */}
              <span className="w2-story-after" aria-hidden="true">بعد أُلارا</span>
              <span className="w2-story-flag">عيّنة</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
