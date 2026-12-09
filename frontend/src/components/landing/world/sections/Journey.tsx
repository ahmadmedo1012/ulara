/**
 * Journey — r404 W2 «من الفوضى إلى الوضوح» pinned storytelling band.
 *
 * Before: a flat four-step numbered track. After: three sticky scroll
 * chapters — طالب · أستاذ · مؤسسة — where a cluttered, tilted composition
 * (scattered papers, stray notes) visibly RELAXES into a clean, spacious
 * one as you scrub the section, revealing a real product skin built from
 * the hermetic preview fixtures (preview-data.ts, labelled «بيانات تجريبية»).
 *
 * Mechanics: the track is 220vh on desktop; a pin-aware progress var
 * (--p, 0..1 across the pin travel) drives EVERYTHING through CSS calc —
 * transform/opacity only, no JS animation loop beyond one rAF-gated read.
 * Below the travel threshold (phones, no-JS, reduced motion) --p resolves
 * to 1: the finished still composition. Role tabs swap the chapter with a
 * View Transition when the API exists (fallback: instant swap).
 *
 * Contracts kept (tests/unit/landing-funnel.test.tsx): the section keeps
 * id="journey", the `.w2-journey-cta` register door — ONE primary
 * «ابدأ الآن» → ROUTES.authRegister, and zero other auth routes.
 */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../../lib/routes';
import { reducedMotion } from '../../../../lib/life/life';
import { ArtDots, ArtStack, SeamArt } from '../worldArt';
import {
  arDigits,
  arPct,
  PREVIEW_ADMIN,
  PREVIEW_COURSE,
  PREVIEW_GRADING,
  PREVIEW_STUDENT,
} from '../preview/preview-data';
import '../../../../styles/r404/public-story.css';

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
    title: 'من مبعثرٍ إلى مسار.',
    body: 'الجدول صورةٌ في الهاتف، والواجب رسالةٌ تائهة، والمحتوى مبعثرٌ بين منصّات — أُلارا تجمع يومك الأكاديمي كله في مكانٍ واحدٍ هادئ.',
    points: ['جدول اليوم بمحاضراته وقاعاته', 'تقدّمك في كل مقرر بنسبةٍ مرئية', 'تنبيهٌ هادئ قبل كل استحقاق'],
    problems: ['ملفات مبعثرة', 'الجدول صورة', 'واجب بلا موعد', 'تنبيهات متأخرة'],
  },
  {
    id: 'teacher',
    tab: 'أستاذ',
    kicker: 'الدور الثاني · الأستاذ',
    title: 'من تصحيحٍ مرهقٍ إلى قرارٍ واعٍ.',
    body: 'الاختبارات تُصحّح تلقائيًا، والواجبات تصلك في مسارٍ واحد مع تتبّعٍ لكل طالب — يبقى وقتك للتدريس، لا للأوراق.',
    points: ['تصحيح تلقائي للموضوعي', 'مصفوفة إتقان لكل مقرّر', 'مراجعة معلَّمة لبحوث الطلاب'],
    problems: ['أوراقٌ بانتظار التصحيح', 'درجاتٌ على أوراقٍ سائبة', 'إتقانُ كل طالب؟ لا أحد يعلم'],
  },
  {
    id: 'admin',
    tab: 'مؤسسة',
    kicker: 'الدور الثالث · المؤسسة',
    title: 'من تقاريرٍ متأخرةٍ إلى قراراتٍ فورية.',
    body: 'تقارير الحضور والأداء وجودة الاختبارات تُبنى من بيانات المنصّة نفسها، بصلاحياتٍ دقيقةٍ لكل دور — من الإدارة إلى ضمان الجودة.',
    points: ['تقارير تُبنى من بيانات المنصّة نفسها', 'صلاحياتٌ دقيقة لكل دور', 'نظرةٌ فورية على صحة الفصل'],
    problems: ['تقريرٌ متأخر', 'أرقامٌ متعارضة', 'من يملك الصلاحية؟'],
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
      <SkinBar title={`تقارير الفصل · ${PREVIEW_ADMIN.faculty}`} />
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

export default function Journey() {
  const [role, setRole] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const chapter = CHAPTERS[role] ?? CHAPTERS[0];
  if (!chapter) return null;
  const Skin = SKINS[chapter.id];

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
    const calc = () => {
      raf = 0;
      const r = track.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const travel = r.height - vh;
      const p = travel > 60 ? Math.max(0, Math.min(1, -r.top / travel)) : 1;
      stage.style.setProperty('--p', p.toFixed(3));
      /* the skin only EXISTS (visibility, not just opacity) once the scrub
         truly begins — a ghost-faint text layer at rest is a contrast lie */
      stage.dataset.p = p > 0.3 ? 'live' : 'rest';
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(calc); };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    calc();
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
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

  return (
    <section className="w2-journey r4-story" id="journey" aria-labelledby="w2-journey-title">
      <div className="w2-sheet-seam" data-w2-reveal aria-hidden="true">
        <SeamArt />
      </div>
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-journey-title">من الفوضى إلى الوضوح.</h2>
        <p className="w2-section-lede">ثلاثة أدوار تعيشها كل يوم — مرّر لتشاهد كيف يهدأ كلٌّ منها داخل أُلارا.</p>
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
                ابدأ الآن
              </Link>
            </div>
          </div>

          <div className="w2-story-stage-wrap">
            {/* ambient washes: the world's shapes haloing the stage */}
            <span className="w2-story-halo" data-tone="peach" aria-hidden="true" />
            <span className="w2-story-halo" data-tone="sky" aria-hidden="true" />
            <div className="w2-story-stage" ref={stageRef}>
            {/* the clutter: tilted problem notes that relax away with --p */}
            <div className="w2-story-clutter" aria-hidden="true">
              <span className="w2-story-dots"><ArtDots w={6} h={4} /></span>
              <span className="w2-story-stack"><ArtStack /></span>
              {chapter.problems.map((t, i) => (
                <span className="w2-story-mess" data-m={i % 4} key={t}>{t}</span>
              ))}
            </div>
            {/* the skin: the real product answer, revealed by --p */}
            <div className="w2-story-skin">
              <Skin />
            </div>
            <span className="w2-story-flag">بيانات تجريبية</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
