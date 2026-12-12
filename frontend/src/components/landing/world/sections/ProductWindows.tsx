/**
 * ProductWindows — REAL ULARA screens inside window frames.
 *
 * Not screenshots: every tab is a real HTML/CSS mini-surface rendered
 * from the hermetic preview data (mirrored 1:1 from the e2e fixtures),
 * inside an original window chrome (tab rail + dot bar + address pill).
 * Keyboard: a real tablist (arrow keys, Home/End, the same a11y
 * contract the app's tabs use). On phones the tab rail scrolls
 * natively; the window body keeps its own scroll area with
 `overscroll-behavior: contain` so a swipe never hijacks the page.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { ScrollTrigger, stageMatchMedia } from '../../../../lib/motion/stage';
import '../../../../styles/landing/landing-stage-chapters.css';
import { SeamArt } from '../worldArt';
import '../../../../styles/landing/stage2-artdir.css';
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
  { id: 'student', label: 'لوحة الطالب' },
  { id: 'course', label: 'المقرر' },
  { id: 'exam', label: 'الاختبار' },
  { id: 'grading', label: 'تصحيح المدرّس' },
  { id: 'admin', label: 'لوحة الإدارة' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ProductWindows() {
  const tabsId = useId();
  const [active, setActive] = useState<TabId>('student');
  const railRef = useRef<HTMLDivElement>(null);
  /* the life gate: demos + count-ups start at 60% visibility, pause
     offscreen / hidden tab / reduced motion (static twin = final frame) */
  const lifeRef = useLifeGate<HTMLDivElement>(0.6);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;
    return stageMatchMedia(({ isDesktop }) => {
      if (!isDesktop) return;
      const st = ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: () => `+=${window.innerHeight * 3.2}`,
        pin: true,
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

  const sectionRef = useRef<HTMLElement>(null);
  /* r420 P3b — the pinned role morph: scroll advances the tabs on
     desktop; ANY manual grab (click/keyboard) of the rail retires
     the auto-advance for the rest of the visit (the visitor owns
     the window the moment they touch it). */
  const manualRef = useRef(false);
  const morphIdxRef = useRef(0);
  const select = (id: TabId, viaScroll = false) => {
    if (!viaScroll) manualRef.current = true;
    setActive(id);
    /* keep the chosen tab chip visible in the scrolling rail */
    const rail = railRef.current;
    const chip = rail?.querySelector<HTMLElement>(`[data-tab="${id}"]`);
    if (rail && chip) {
      const right = chip.offsetLeft + chip.offsetWidth;
      if (right > rail.scrollLeft + rail.clientWidth || chip.offsetLeft < rail.scrollLeft) {
        chip.scrollIntoView({ block: 'nearest', inline: 'center' });
      }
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
    <section className="w2-windows" id="product" aria-labelledby="w2-windows-title" ref={sectionRef}>
      <div className="w2-sheet-seam" data-w2-reveal aria-hidden="true">
        <SeamArt />
      </div>
      <div className="w2-section-head" data-w2-reveal>
        <h2 className="w2-section-title" id="w2-windows-title">أُلارا من الداخل</h2>
        <p className="w2-section-lede">
          كيف تبدو المنصّة في يوم دراسي عادي؟ خمس شاشات حقيقية من بيئة العرض، بدّل بينها.
        </p>
      </div>

      <div className="w2-window" ref={lifeRef} data-w2-reveal data-w2-delay="1">
        <div className="w2-window-chrome" aria-hidden="true">
          <span className="w2-window-dots"><i /><i /><i /></span>
          <span className="w2-window-address">ulara.app</span>
          <span className="w2-window-sample-tag">بيانات تجريبية</span>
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
        >
          {active === 'student' && <StudentView />}
          {active === 'course' && <CourseView />}
          {active === 'exam' && <ExamView />}
          {active === 'grading' && <GradingView />}
          {active === 'admin' && <AdminView />}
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

function StudentView() {
  const s = PREVIEW_STUDENT;
  return (
    <div className="w2-scr w2-scr--student">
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
}

function CourseView() {
  const c = PREVIEW_COURSE;
  return (
    <div className="w2-scr w2-scr--course">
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
      </div>
    </div>
  );
}

function ExamView() {
  const ex = PREVIEW_EXAM;
  const q = ex.question;
  return (
    <div className="w2-scr w2-scr--exam">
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
      <p className="w2-scr-note">عرض توضيحي لبيئة الاختبار المؤقّت، لا يُحتسب ضمن أي نتيجة.</p>
    </div>
  );
}

function GradingView() {
  const g = PREVIEW_GRADING;
  return (
    <div className="w2-scr w2-scr--grading">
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
            <span role="cell">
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
}

/** The pending grade counts up to its fixture value when seen — the
 *  "grade arriving" moment of the demo. */
function PendingGrade({ grade, of: _of }: { grade: number; of: number }) {
  const ref = useCountUp<HTMLElement>(grade, (n) => arDigits(n.toFixed(1)));
  return (
    <b ref={ref}>{arDigits(grade.toFixed(1))}</b>
  );
}

function AdminView() {
  const a = PREVIEW_ADMIN;
  return (
    <div className="w2-scr w2-scr--admin">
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
      {/* the notification demo: a real fixture event slides in, holds,
          and hands the frame back — paused unless the window is alive */}
      <div className="w2-toast" data-life-demo="toast" aria-hidden="true">
        <span className="w2-toast-dot" />
        <span>نُشرت درجة «{PREVIEW_EXAM.title}» للشعبة</span>
      </div>
      <p className="w2-scr-note">مؤشرات بيئة العرض: أرقام تجريبية لغرض الاستعراض.</p>
    </div>
  );
}
