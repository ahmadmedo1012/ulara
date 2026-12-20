/**
 * ProductWindows — «أُلارا من الداخل»: THE HERO OBJECT of the page.
 *
 * r422 W1: the chapter is re-composed around one monumental window —
 * scaled to the poster grid (~1160px), seated in an INK frame with a
 * deep cast shadow, its role rail reading as five labelled role chips
 * with a sliding indicator, and the SAME window morphing between the
 * five real screens (scroll drives the morph on desktop; any manual
 * grab retires the auto-advance). A pointer tilt (fine pointers only)
 * keeps the object alive under the cursor. Every tab is still a real
 * HTML/CSS mini-surface rendered from the hermetic preview data —
 * no screenshots.
 *
 * Keyboard: a real tablist (arrow keys, Home/End — the app's own a11y
 * contract). On phones the rail scrolls natively; the window body
 * keeps its own scroll area with `overscroll-behavior: contain` so a
 * swipe never hijacks the page.
 */
import { memo, useEffect, useId, useRef, useState } from 'react';
import { gsap, ScrollTrigger, stageEase, stageFinePointer, stageMatchMedia, stageReducedMotion } from '../../../../lib/motion/stage';
import '../../../../styles/landing/landing-stage-chapters.css';
import { SeamArt } from '../worldArt';
import '../../../../styles/landing/stage2-artdir.css';
import '../../../../styles/landing/landing-hero-object.css';
import { useCountUp } from '../../../../lib/life/useLife';
import { useLifeGate } from '../life/hooks';
import {
  PREVIEW_ADMIN,
  PREVIEW_COURSE,
  PREVIEW_EXAM,
  PREVIEW_GRADING,
  PREVIEW_STUDENT,
  arDigits,
  arPct,
} from '../preview/preview-data';

const TABS = [
  { id: 'student', label: 'لوحة الطالب', tone: 'lilac' },
  { id: 'course', label: 'المقرر', tone: 'sky' },
  { id: 'exam', label: 'الاختبار', tone: 'sun' },
  { id: 'grading', label: 'تصحيح المدرّس', tone: 'peach' },
  { id: 'admin', label: 'لوحة الإدارة', tone: 'mint' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ProductWindows() {
  const tabsId = useId();
  const [active, setActive] = useState<TabId>('student');
  const railRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  /* the life gate: demos + count-ups start at 60% visibility, pause
     offscreen / hidden tab / reduced motion (static twin = final frame) */
  const lifeRef = useLifeGate<HTMLDivElement>(0.6);

  const activeIdx = Math.max(0, TABS.findIndex((t) => t.id === active));

  /* r422 W1e — phone story: the body is a snap panel track; a swipe
     selects the nearest panel (direction-agnostic: nearest centre).
     The rail chips scroll the track; native scroll, never hijacked. */
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return undefined;
    let raf = 0;
    const sync = () => {
      raf = 0;
      const panels = [...body.querySelectorAll<HTMLElement>('.w2-win-panel')];
      if (panels.length < 2) return;
      const cx = body.getBoundingClientRect().left + body.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      panels.forEach((p, i) => {
        const r = p.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - cx);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      const id = TABS[best]?.id;
      if (id && id !== activeRef.current) {
        manualRef.current = true;
        morphIdxRef.current = best;
        setActive(id);
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(sync); };
    body.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      body.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  const activeRef = useRef<TabId>('student');
  activeRef.current = active;

  /* r420 P3b — the pinned role morph (scroll advances the tabs on
     desktop; ANY manual grab of the rail retires the auto-advance). */
  const manualRef = useRef(false);
  const morphIdxRef = useRef(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;
    return stageMatchMedia(({ isDesktop }) => {
      if (!isDesktop) return;
      const st = ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: () => `+=${window.innerHeight * 2.6}`,
        pin: true,
        pinType: 'transform',
        onUpdate: (self) => {
          if (manualRef.current) return;
          const idx = Math.min(TABS.length - 1, Math.floor(self.progress * TABS.length));
          if (idx !== morphIdxRef.current) {
            morphIdxRef.current = idx;
            select(TABS[idx]!.id, true);
          }
        },
      });
      return () => { st.kill(); };
    });
  }, []);

  /* the object enters with weight: rise + settle as the chapter
     arrives (fine pointers, motion allowed; RM keeps the CSS reveal) */
  useEffect(() => {
    const section = sectionRef.current;
    const frame = frameRef.current;
    if (!section || !frame || stageReducedMotion()) return undefined;
    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top 82%',
      once: true,
      onEnter: () => {
        gsap.fromTo(
          frame,
          { y: 64, scale: 0.955, opacity: 0.001 },
          { y: 0, scale: 1, opacity: 1, duration: 0.9, ease: stageEase('out'), clearProps: 'transform' },
        );
      },
    });
    return () => { st.kill(); };
  }, []);

  /* cursor tilt: the object leans toward the pointer (fine pointers
     only; quickTo composites with the entrance via clearProps above) */
  useEffect(() => {
    const section = sectionRef.current;
    const frame = frameRef.current;
    if (!section || !frame || !stageFinePointer() || stageReducedMotion()) return undefined;
    gsap.set(frame, { transformPerspective: 1400 });
    const rx = gsap.quickTo(frame, 'rotationX', { duration: 0.7, ease: 'power3.out' });
    const ry = gsap.quickTo(frame, 'rotationY', { duration: 0.7, ease: 'power3.out' });
    const onMove = (e: PointerEvent) => {
      const r = frame.getBoundingClientRect();
      if (!r.height) return;
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      ry(px * 4.5);
      rx(-py * 3.5);
    };
    const onLeave = () => { rx(0); ry(0); };
    section.addEventListener('pointermove', onMove);
    section.addEventListener('pointerleave', onLeave);
    return () => {
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const select = (id: TabId, viaScroll = false) => {
    if (!viaScroll) manualRef.current = true;
    morphIdxRef.current = TABS.findIndex((t) => t.id === id);
    setActive(id);
    /* the same window turns to its new screen: a small yaw + settle
       sells the morph while the arriving blocks stagger in (CSS).
       Reduced motion / jsdom: the state swap is the whole story. */
    const frame = frameRef.current;
    if (frame && !stageReducedMotion()) {
      gsap.fromTo(
        frame,
        { rotateY: -5, scale: 0.988 },
        { rotateY: 0, scale: 1, duration: 0.55, ease: stageEase('out'), overwrite: 'auto', clearProps: 'rotateY,scale' },
      );
    }
    /* keep the chosen tab chip visible in the scrolling rail, and on
       phones bring the chosen PANEL into the snap track */
    const rail = railRef.current;
    const chip = rail?.querySelector<HTMLElement>(`[data-tab="${id}"]`);
    if (rail && chip) {
      const right = chip.offsetLeft + chip.offsetWidth;
      if (right > rail.scrollLeft + rail.clientWidth || chip.offsetLeft < rail.scrollLeft) {
        chip.scrollIntoView({ behavior: stageReducedMotion() ? 'instant' : 'auto', block: 'nearest', inline: 'center' });
      }
    }
    const body = bodyRef.current;
    if (body && body.scrollWidth > body.clientWidth + 2) {
      const panel = body.querySelectorAll<HTMLElement>('.w2-win-panel')[morphIdxRef.current];
      panel?.scrollIntoView({ behavior: stageReducedMotion() ? 'instant' : 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === active);
    let next = -1;
    if (e.key === 'ArrowLeft') next = (i + 1) % TABS.length; /* RTL: left = forward */
    else if (e.key === 'ArrowRight') next = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next >= 0) {
      e.preventDefault();
      select(TABS[next]!.id);
      railRef.current?.querySelector<HTMLElement>(`[data-tab="${TABS[next]!.id}"]`)?.focus();
    }
  };

  return (
    <section className="w2-windows w2-object-chapter" id="product" aria-labelledby="w2-windows-title" ref={sectionRef}>
      <div className="w2-sheet-seam" data-w2-reveal aria-hidden="true">
        <SeamArt />
      </div>
      <div className="w2-section-head w2-object-head" data-w2-reveal>
        <div className="w2-object-head-copy">
          <h2 className="w2-section-title" id="w2-windows-title">أُلارا من الداخل</h2>
          <p className="w2-section-lede">
            خمس شاشات من المنصّة، داخل نافذة واحدة تتحوّل بين أدوار الجامعة.
          </p>
        </div>
        <p className="w2-object-meta" aria-hidden="true">
          <b dir="ltr">{String(activeIdx + 1).padStart(2, '0')}</b>
          <span dir="ltr">/ {String(TABS.length).padStart(2, '0')}</span>
          <em>{TABS[activeIdx]?.label}</em>
        </p>
      </div>

      <div className="w2-window" ref={lifeRef} data-w2-reveal data-w2-delay="1">
        <div className="w2-window-frame3d" ref={frameRef}>
          <div className="w2-window-chrome" aria-hidden="true">
            <span className="w2-window-dots"><i /><i /><i /></span>
            <span className="w2-window-address">ulara.app</span>
            <span className="w2-window-sample-tag">عيّنة</span>
          </div>
          <div
            className="w2-window-rail"
            role="tablist"
            aria-label="شاشات المنصّة"
            ref={railRef}
            onKeyDown={onKey}
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`${tabsId}-${t.id}`}
                aria-controls={`${tabsId}-panel`}
                data-tab={t.id}
                aria-selected={active === t.id ? 'true' : 'false'}
                tabIndex={active === t.id ? 0 : -1}
                className="w2-window-tab"
                onClick={() => select(t.id)}
              >
                <i className="w2-window-tab-tone" data-tone={t.tone} aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </div>
          <div
            className="w2-window-body"
            role="tabpanel"
            id={`${tabsId}-panel`}
            aria-labelledby={`${tabsId}-${active}`}
            tabIndex={0}
            ref={bodyRef}
          >
            {/* r422 W1e — all five screens stay mounted: desktop shows the
                active one (CSS), phones snap-swipe through them as panels
                with one idea per screen. Inactive panels are aria-hidden;
                the rail remains the keyboard/AT path. r441: hidden panels
                are also inert — their inner .w2-scr tabIndex=0 (r442 W4,
                scrollable-region) otherwise stays tabbable behind
                aria-hidden (axe aria-hidden-focus ×4, both CI axe gates
                red), and inert keeps the r439 prop-less memo intact. */}
            {TABS.map((t) => (
              <div
                key={t.id}
                className="w2-win-panel"
                data-on={active === t.id || undefined}
                aria-hidden={active === t.id ? undefined : 'true'}
                tabIndex={active === t.id ? 0 : -1}
                {...(active === t.id ? {} : { inert: '' })}
              >
                {t.id === 'student' && <StudentView />}
                {t.id === 'course' && <CourseView />}
                {t.id === 'exam' && <ExamView />}
                {t.id === 'grading' && <GradingView />}
                {t.id === 'admin' && <AdminView />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── the five real screens (fixture data only) ─────────────── */

/** A KPI whose number counts up ONCE from the fixture value — the one
 *  numeral formatter (arDigits/arPct) rides through every frame. */
function CountKpi({ to, format, label }: { to: number; format: (n: number) => string; label: string }) {
  const ref = useCountUp<HTMLElement>(to, format);
  return (
    <div className="w2-kpi">
      <b ref={ref}>{format(to)}</b>
      <span>{label}</span>
    </div>
  );
}

/* r439 — the five views are STATIC screens: their former `active` prop
   drove only a tabIndex that now rides the panel wrapper, so each view
   renders ONCE and React.memo makes the scroll-driven tab morph a
   five-attribute flip instead of re-committing five fixture screens
   mid-glide (the measured scroll long-task driver: React mutation
   effects ≈30% of scroll CPU + GSAP re-init against re-rendered nodes). */
const StudentView = memo(function StudentView() {
  const s = PREVIEW_STUDENT;
  return (
    <div className="w2-scr w2-scr--student" role="group" aria-label="لوحة الطالب" tabIndex={0}>
      <header className="w2-scr-head">
        <span className="w2-avatar" aria-hidden="true">{s.initials}</span>
        <div>
          <b className="w2-scr-title">{s.name}</b>
          <span className="w2-scr-sub">{s.department} · {s.faculty}</span>
        </div>
        {/* the term-progress ring: draws to the real fixture value */}
        <span
          className="w2-ring"
          data-life-demo="ring"
          role="img"
          aria-label={`تقدّم الفصل ${arPct(s.termProgressPct)}`}
          style={{ ['--ring-to' as string]: String(100 - s.termProgressPct) }}
        >
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <circle className="w2-ring-track" cx="18" cy="18" r="15.9155" />
            <circle className="w2-ring-fill" cx="18" cy="18" r="15.9155" pathLength={100} />
          </svg>
          <b aria-hidden="true">{arPct(s.termProgressPct)}</b>
        </span>
        <span className="w2-chip w2-chip--ok">{s.term}</span>
      </header>
      <div className="w2-scr-kpis">
        <CountKpi to={s.gpa} format={(n) => arDigits(n.toFixed(2))} label="المعدّل" />
        <CountKpi to={s.kpi.attendancePct} format={(n) => arPct(Math.round(n))} label="الحضور" />
        <CountKpi to={s.kpi.courses} format={(n) => arDigits(Math.round(n))} label="مقررات الفصل" />
        <CountKpi to={s.kpi.pendingAssignments} format={(n) => arDigits(Math.round(n))} label="واجبات معلّقة" />
      </div>
      <div className="w2-scr-rows">
        <b className="w2-scr-rows-title">جدول اليوم</b>
        {s.today.map((c) => (
          <div className="w2-row" key={c.code}>
            <span className="w2-row-dot" data-next={c.tomorrow ? 'true' : 'false'} aria-hidden="true" />
            <div className="w2-row-main">
              <b>{c.course}</b>
              <span>{c.code} · {c.room}</span>
            </div>
            <time className="w2-row-time" dir="ltr">{c.time}</time>
          </div>
        ))}
        <div className="w2-row w2-row--task">
          <span className="w2-row-dot" data-todo="true" aria-hidden="true" />
          <div className="w2-row-main">
            <b>{s.assignment.title}</b>
            <span>{s.assignment.course} · الاستحقاق خلال {arDigits(s.assignment.dueInDays)} أيام</span>
          </div>
          <span className="w2-chip w2-chip--amber">واجب</span>
        </div>
      </div>
    </div>
  );
});

const CourseView = memo(function CourseView() {
  const c = PREVIEW_COURSE;
  const nextSession = PREVIEW_STUDENT.today.find((cl) => cl.code === c.code);
  return (
    <div className="w2-scr w2-scr--course" role="group" aria-label="المقرر" tabIndex={0}>
      <header className="w2-scr-head">
        <span className="w2-chip">{c.code}</span>
        <div>
          <b className="w2-scr-title">{c.title}</b>
          <span className="w2-scr-sub">تقدّمك في المقرر</span>
        </div>
      </header>
      <div className="w2-progress" role="img" aria-label={`التقدّم ${arPct(c.progressPct)}`}>
        <i style={{ ['--fill-scale' as string]: String(c.progressPct / 100) }} data-life-demo="fill" />
      </div>
      <div className="w2-scr-rows">
        <b className="w2-scr-rows-title">المحاضرات</b>
        {c.lectures.map((l) => (
          <div className="w2-row" key={l.n} data-current={l.current ? 'true' : undefined}>
            <span className="w2-row-num" data-done={l.done ? 'true' : 'false'} aria-hidden="true">
              {l.done ? '✓' : arDigits(l.n)}
            </span>
            <div className="w2-row-main">
              <b>{l.title}</b>
              <span>{arDigits(l.minutes)} دقيقة</span>
              {l.current && (
                <i className="w2-lecture-live" data-life-demo="lecture" aria-hidden="true" />
              )}
            </div>
            {l.current && <span className="w2-chip w2-chip--amber">الحالية</span>}
          </div>
        ))}
        {/* r422 fill: the course's own next session (same fixture day) —
            closes the window body instead of trailing into void */}
        {nextSession && (
          <div className="w2-row w2-row--task">
            <span className="w2-row-dot" data-todo="true" aria-hidden="true" />
            <div className="w2-row-main">
              <b>الجلسة القادمة</b>
              <span>{nextSession.code} · {nextSession.room}</span>
            </div>
            <time className="w2-row-time" dir="ltr">{nextSession.time}</time>
          </div>
        )}
      </div>
    </div>
  );
});

const ExamView = memo(function ExamView() {
  const ex = PREVIEW_EXAM;
  const q = ex.question;
  return (
    <div className="w2-scr w2-scr--exam" role="group" aria-label="الاختبار" tabIndex={0}>
      <header className="w2-scr-head">
        <div>
          <b className="w2-scr-title">{ex.title}</b>
          <span className="w2-scr-sub">{ex.course}</span>
        </div>
        <span className="w2-chip w2-chip--ok w2-timer" data-life-demo="timer">مؤقّت · 45:12</span>
      </header>
      <div className="w2-exam-q">
        <b className="w2-exam-q-n">السؤال {arDigits(q.n)} من {arDigits(q.of)}</b>
        <p>{q.text}</p>
      </div>
      <div className="w2-exam-options" role="group" aria-label="الخيارات">
        {q.options.map((o, i) => (
          <div
            className="w2-option"
            key={o}
            data-state={i === 1 ? 'picked' : i === q.answerIndex ? 'answer' : 'idle'}
          >
            <span className="w2-option-letter" aria-hidden="true">
              {['أ', 'ب', 'ج', 'د'][i]}
            </span>
            <span className="w2-option-text">{o}</span>
            {i === 1 && <span className="w2-chip w2-chip--ok">اختيارك</span>}
            {i === q.answerIndex && i !== 1 && <span className="w2-chip w2-chip--ok">الصحيح</span>}
          </div>
        ))}
      </div>
      {/* r422 fill: the question map + nav row — the fixture's own
          n/of (4 من 12) rendered as segments; the demo screen's
          bottom edge now reads as a real exam surface, not a void */}
      <div className="w2-exam-segs" aria-hidden="true">
        {Array.from({ length: q.of }, (_, i) => (
          <span key={i} className="w2-exam-seg" data-state={i + 1 < q.n ? 'done' : i + 1 === q.n ? 'current' : 'todo'} />
        ))}
      </div>
      <div className="w2-exam-nav" aria-hidden="true">
        <span className="w2-exam-navbtn" data-kind="ghost">السابق</span>
        <span className="w2-exam-navbtn" data-kind="primary">السؤال التالي</span>
      </div>
      <p className="w2-scr-note">عيّنة</p>
    </div>
  );
});

const GradingView = memo(function GradingView() {
  const g = PREVIEW_GRADING;
  return (
    <div className="w2-scr w2-scr--grading" role="group" aria-label="تصحيح المدرّس" tabIndex={0}>
      <header className="w2-scr-head">
        <span className="w2-avatar" aria-hidden="true">ل.ف</span>
        <div>
          <b className="w2-scr-title">{g.course}</b>
          <span className="w2-scr-sub">تصحيح {g.teacher} — إرسالات الطلاب</span>
        </div>
      </header>
      <div className="w2-scr-table" role="table" aria-label="إرسالات الطلاب">
        <div className="w2-trow w2-trow--head" role="row">
          <span role="columnheader">الطالب</span>
          <span role="columnheader">الرقم الجامعي</span>
          <span role="columnheader">الدرجة</span>
          <span role="columnheader">الحالة</span>
        </div>
        {g.rows.map((r) => (
          <div className="w2-trow" role="row" key={r.id} data-row-status={r.status}>
            <span role="cell">{r.student}</span>
            <span role="cell" dir="ltr">{r.id}</span>
            <span role="cell" dir="ltr">
              {r.status === 'pending' ? <PendingGrade grade={r.grade} of={r.of} /> : <b>{arDigits(r.grade.toFixed(1))}</b>}
              {' '}/ {arDigits(r.of)}
            </span>
            <span role="cell">
              <span className={`w2-chip ${r.status === 'published' ? 'w2-chip--ok' : 'w2-chip--amber'}`} data-life-demo={r.status === 'pending' ? 'publish' : undefined}>
                {r.status === 'published' ? 'نُشرت' : 'بانتظار المراجعة'}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
});

/** The pending grade counts up to its fixture value when seen — the
 *  "grade arriving" moment of the demo. */
function PendingGrade({ grade, of: _of }: { grade: number; of: number }) {
  const ref = useCountUp<HTMLElement>(grade, (n) => arDigits(n.toFixed(1)));
  return (
    <b ref={ref}>{arDigits(grade.toFixed(1))}</b>
  );
}

const AdminView = memo(function AdminView() {
  const a = PREVIEW_ADMIN;
  return (
    <div className="w2-scr w2-scr--admin" role="group" aria-label="لوحة الإدارة" tabIndex={0}>
      <header className="w2-scr-head">
        <div>
          <b className="w2-scr-title">نظرة عامة</b>
          <span className="w2-scr-sub">{a.faculty} · لوحة الإدارة</span>
        </div>
        <span className="w2-chip w2-chip--ok">النظام يعمل</span>
      </header>
      <div className="w2-scr-kpis">
        {a.stats.map((s) => (
          <CountKpi key={s.label} to={s.value} format={(n) => arDigits(Math.round(n))} label={s.label} />
        ))}
      </div>
      {/* r422 fill: the institution's day in fixture events (the exam
          grade, the open assignment, the student) — the admin screen
          now fills its window like the other four instead of voiding */}
      <div className="w2-scr-rows">
        <b className="w2-scr-rows-title">نشاط المؤسسة اليوم</b>
        <div className="w2-row">
          <span className="w2-row-dot" aria-hidden="true" />
          <div className="w2-row-main">
            <b>نُشرت درجة «{PREVIEW_EXAM.title}»</b>
            <span>{PREVIEW_EXAM.course}</span>
          </div>
          <span className="w2-chip w2-chip--ok">درجة</span>
        </div>
        <div className="w2-row w2-row--task">
          <span className="w2-row-dot" data-todo="true" aria-hidden="true" />
          <div className="w2-row-main">
            <b>{PREVIEW_STUDENT.assignment.title}</b>
            <span>{PREVIEW_STUDENT.assignment.course} · الاستحقاق خلال {arDigits(PREVIEW_STUDENT.assignment.dueInDays)} أيام</span>
          </div>
          <span className="w2-chip w2-chip--amber">واجب</span>
        </div>
        <div className="w2-row">
          <span className="w2-row-dot" aria-hidden="true" />
          <div className="w2-row-main">
            <b>{PREVIEW_STUDENT.name}</b>
            <span>{PREVIEW_STUDENT.department} · {PREVIEW_STUDENT.faculty}</span>
          </div>
          <span className="w2-chip w2-chip--ok">طالب</span>
        </div>
      </div>
      {/* the notification demo: a real fixture event slides in, holds,
          and hands the frame back — paused unless the window is alive */}
      <div className="w2-toast" data-life-demo="toast" aria-hidden="true">
        <span className="w2-toast-dot" />
        <span>نُشرت درجة «{PREVIEW_EXAM.title}» للشعبة</span>
      </div>
      <p className="w2-scr-note">عيّنة</p>
    </div>
  );
});
