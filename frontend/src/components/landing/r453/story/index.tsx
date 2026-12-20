import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Building2, CalendarCheck2, ChartNoAxesColumn, ClipboardList, FolderOpen, GraduationCap, Layers3, Network, Presentation, ScanLine } from 'lucide-react';
import { getLenis } from '../../../../lib/motion/sheetLenis';
import { chapterAt, chapterPosition, chapterCaptures, chapters, demoCourse, perspectives, resultPerspectives, type StorySeat } from './story-data';
import './terminal-story.css';

const PINNED = '(min-width: 900px) and (min-height: 650px) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const icons = { structure: Network, course: Layers3, attendance: CalendarCheck2, materials: FolderOpen, assessment: ClipboardList, results: ChartNoAxesColumn };
const roleIcons = { student: GraduationCap, teacher: Presentation, admin: Building2 };
const indexLabel = (index: number) => String(index + 1).padStart(2, '0');
const captureSizes = {
  structure: [[800, 203], [350, 190]],
  'admin-course': [[1044, 191], [350, 382]],
  'admin-offering': [[560, 594], [358, 594]],
  'student-course': [[884, 391], [350, 557]],
  'student-lectures': [[884, 234], [350, 435]],
  'student-materials': [[574, 248], [350, 159]],
  'teacher-attendance': [[574, 410], [350, 583]],
  'student-schedule': [[884, 181], [350, 205]],
  'student-exams': [[884, 120], [350, 258]],
  'student-results': [[884, 154], [350, 126]],
  'teacher-grades': [[884, 274], [350, 771]],
  'teacher-assignments': [[884, 174], [350, 322]],
  'admin-reports': [[1044, 152], [350, 233]],
} as const;

function ProductCapture({ seat, label }: { seat: StorySeat; label: string }) {
  const base = `${import.meta.env.BASE_URL}media/r453/story/${seat}`;
  const [[width, height], [phoneWidth, phoneHeight]] = captureSizes[seat];
  return <picture className="terminal-story-capture" data-story-capture={seat}>
    <source media="(width < 700px)" type="image/avif" srcSet={`${base}-phone.avif`} width={phoneWidth} height={phoneHeight} />
    <source media="(width < 700px)" type="image/webp" srcSet={`${base}-phone.webp`} width={phoneWidth} height={phoneHeight} />
    <source type="image/avif" srcSet={`${base}-wide.avif`} />
    <img src={`${base}-wide.webp`} width={width} height={height} loading="lazy" decoding="async" alt={`${label} في أُلارا، ببيانات تجريبية`} />
  </picture>;
}

function Notch() {
  return <svg className="terminal-story-notch" viewBox="0 0 1440 36" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 36V27H230C255 27 267 22 283 10C295 2 307 0 325 0H1115C1133 0 1145 2 1157 10C1173 22 1185 27 1210 27H1440V36Z" />
  </svg>;
}

function CourseKey({ role = false, room = false }: { role?: boolean; room?: boolean }) {
  return <div className="terminal-story-key" data-roles={role}>
    <ScanLine size={18} aria-hidden="true" />
    <span className="terminal-story-key-code"><bdi>{demoCourse.code}</bdi></span>
    <strong>{demoCourse.name}</strong>
    <span className="terminal-story-key-term">الفصل <bdi>{demoCourse.term}</bdi>{room && <> · قاعة <bdi>{demoCourse.room}</bdi></>}</span>
  </div>;
}

export function TerminalLifecycleStory() {
  const heading = useId();
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const progressRail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [selectedCapture, setSelectedCapture] = useState<Partial<Record<(typeof chapters)[number]['id'], number>>>({});
  const manual = useRef(0);

  function bounds() {
    if (!track.current || !stage.current) return;
    const rect = track.current.getBoundingClientRect();
    return { start: window.scrollY + rect.top - (Number.parseFloat(getComputedStyle(stage.current).top) || 0), length: Math.max(1, rect.height - stage.current.offsetHeight) };
  }

  useEffect(() => {
    const media = window.matchMedia(PINNED);
    const header = track.current?.closest('.terminal-home')?.querySelector('header.tl-header');
    let frame = 0;
    const readScroll = () => {
      frame = 0;
      if (!media.matches) return;
      if (header) stage.current?.style.setProperty('--story-stage-top', `${Math.ceil(header.getBoundingClientRect().bottom) + 12}px`);
      const box = bounds();
      if (!box) return;
      const progress = Math.min(1, Math.max(0, (window.scrollY - box.start) / box.length));
      progressRail.current?.style.setProperty('--story-progress', `${progress}`);
      setActive(chapterAt(progress));
    };
    const invalidate = () => { if (media.matches && !frame) frame = requestAnimationFrame(readScroll); };
    const syncMode = () => {
      if (media.matches) invalidate();
      else { cancelAnimationFrame(frame); frame = 0; progressRail.current?.style.removeProperty('--story-progress'); setActive(manual.current); }
    };
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(invalidate) : null;
    if (track.current) resize?.observe(track.current);
    if (stage.current) resize?.observe(stage.current);
    if (header) resize?.observe(header);
    window.addEventListener('scroll', invalidate, { passive: true });
    window.addEventListener('resize', invalidate, { passive: true });
    media.addEventListener('change', syncMode);
    syncMode();
    return () => {
      window.removeEventListener('scroll', invalidate); window.removeEventListener('resize', invalidate);
      media.removeEventListener('change', syncMode); resize?.disconnect(); cancelAnimationFrame(frame);
    };
  }, []);

  function choose(index: number) {
    if (index < 0 || index >= chapters.length) return;
    manual.current = index;
    setActive(index);
    if (!window.matchMedia(PINNED).matches) return;
    const box = bounds();
    if (!box) return;
    const top = box.start + box.length * chapterPosition(index);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(top, { immediate: true });
    else window.scrollTo({ top, behavior: 'instant' });
  }

  const chapter = chapters[active]!;
  const ChapterIcon = icons[chapter.icon];
  const captures = chapterCaptures[chapter.id];
  const captureIndex = selectedCapture[chapter.id] ?? 0;
  const capture = captures?.[captureIndex];
  const mediaLabel = capture?.mediaLabel ?? chapter.mediaLabel;
  return <section id="university-lifecycle" className="terminal-story terminal-lifecycle" dir="rtl" data-terminal-section="S7A" data-terminal-surface="dark" aria-labelledby={heading}>
    <Notch />
    <div className="terminal-shell">
      <header className="terminal-story-heading" data-terminal-arrival="rule">
        <p className="terminal-story-kicker"><span className="terminal-story-cross" aria-hidden="true" /> رحلة المقرّر <bdi>S7A</bdi></p>
        <h2 id={heading}>من بداية الفصل إلى إعلان النتيجة</h2>
        <p>نتتبّع مقرّرًا واحدًا عبر ست محطّات: من مكانه في هيكل الجامعة إلى نتائج طلابه.</p>
      </header>
      <div className="terminal-story-track" ref={track}>
        <div className="terminal-story-stage" ref={stage} data-story-chapter={chapter.id}>
          <CourseKey room={chapter.id === 'attendance'} />
          <div className="terminal-story-timeline" ref={progressRail} style={{ '--story-step': (active + 1) / chapters.length } as CSSProperties}>
            <span className="terminal-story-progress" aria-hidden="true" />
            <div className="terminal-story-chapters" role="group" aria-label="محطّات رحلة المقرّر">
              {chapters.map((item, i) => <button type="button" key={item.id} aria-label={`${indexLabel(i)} ${item.short}`} aria-pressed={i === active} onClick={() => choose(i)}>
                <bdi>{indexLabel(i)}</bdi><span>{item.short}</span>
              </button>)}
            </div>
          </div>
          <div className="terminal-story-layout">
            <article className="terminal-story-copy">
              <div className="terminal-story-counter" aria-hidden="true"><bdi>{indexLabel(active)}</bdi><span><bdi>/ 06</bdi></span></div>
              <div className="terminal-story-copy-in" key={chapter.id}>
                <p className="terminal-story-context"><ChapterIcon size={17} aria-hidden="true" />{chapter.context}</p>
                <h3>{chapter.title}</h3>
                <p>{chapter.text}</p>
                <div className="terminal-story-flow"><span>{chapter.from}</span><ArrowLeft size={15} aria-hidden="true" /><span>{chapter.to}</span></div>
              </div>
              <div className="terminal-story-arrows" role="group" aria-label="التنقّل بين المحطّات">
                <button type="button" aria-label="المحطّة السابقة" disabled={active === 0} onClick={() => choose(active - 1)}><ArrowRight size={20} aria-hidden="true" /></button>
                <button type="button" aria-label="المحطّة التالية" disabled={active === chapters.length - 1} onClick={() => choose(active + 1)}><ArrowLeft size={20} aria-hidden="true" /></button>
              </div>
            </article>
            <figure className="terminal-story-figure">
              <div className="terminal-story-window">
                <div className="terminal-story-window-top"><span aria-hidden="true"><i /><i /><i /></span>
                  {captures && <div className="terminal-story-view-toggle" role="group" aria-label="الواجهات في هذه المحطّة">
                    {captures.map((item, i) => <button type="button" key={item.seat} aria-pressed={captureIndex === i} onClick={() => setSelectedCapture(previous => ({ ...previous, [chapter.id]: i }))}>{item.name}</button>)}
                  </div>}
                  <bdi>{demoCourse.code} / {indexLabel(active)}</bdi>
                </div>
                <div className="terminal-story-window-screen">
                  {chapters.map((item, i) => <div className="terminal-story-frame" key={item.id} data-current={i === active} aria-hidden={i !== active}>
                    {Math.abs(i - active) <= 1 && <ProductCapture seat={i === active && capture ? capture.seat : item.seat} label={i === active ? mediaLabel : item.mediaLabel} />}
                  </div>)}
                </div>
              </div>
              <figcaption><span>{mediaLabel}</span><span>بيانات تجريبية</span></figcaption>
            </figure>
          </div>
        </div>
      </div>
    </div>
  </section>;
}

export function TerminalConnectedRoles() {
  const heading = useId();
  const tabGroup = useId();
  const [active, setActive] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const role = perspectives[active]!;

  function keys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = perspectives.length - 1;
    else if (event.key === 'ArrowLeft') next = (index + 1) % perspectives.length;
    else if (event.key === 'ArrowRight') next = (index + perspectives.length - 1) % perspectives.length;
    else return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return <section id="connected-roles" className="terminal-story terminal-story-roles" dir="rtl" data-terminal-section="S7B" data-terminal-surface="light" aria-labelledby={heading}>
    <Notch />
    <div className="terminal-shell">
      <header className="terminal-story-heading" data-terminal-arrival="rule">
        <p className="terminal-story-kicker"><span className="terminal-story-cross" aria-hidden="true" /> الأدوار المتّصلة <bdi>S7B</bdi></p>
        <h2 id={heading}>كلّ دور يرى ما يحتاجه</h2>
        <p>شُعبة واحدة من المقرّر نفسه: الطالب يتعلّم، والمدرّس يدير التدريس، والإدارة تنظّم تقديمه. لكلّ دور واجهته وصلاحياته.</p>
      </header>
      <div className="terminal-role-modes" role="group" aria-label="نشاط المقرّر المشترك">
        <button type="button" aria-pressed={!showResults} onClick={() => setShowResults(false)}>داخل المقرّر</button>
        <button type="button" aria-pressed={showResults} onClick={() => setShowResults(true)}>النتائج والتقارير</button>
      </div>
      <div className="terminal-role-board" data-role-focus={role.id}>
        <CourseKey role />
        <div className="terminal-role-connect" aria-hidden="true">
          <svg viewBox="0 0 900 84" preserveAspectRatio="none">
            <path data-line="student" pathLength="1" d="M450 0V18L477 43H729L750 64V84" />
            <path data-line="teacher" pathLength="1" d="M450 0V84" />
            <path data-line="admin" pathLength="1" d="M450 0V18L423 43H171L150 64V84" />
          </svg>
          <ArrowDown size={18} />
        </div>
        <div className="terminal-role-tabs" role="tablist" aria-label="وجهات النظر حول المقرّر">
          {perspectives.map((item, i) => {
            const RoleIcon = roleIcons[item.id];
            return <button type="button" role="tab" key={item.id} ref={element => { tabs.current[i] = element; }} id={`${tabGroup}-${item.id}`} aria-controls={`${tabGroup}-${item.id}-panel`}
              aria-selected={i === active} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)} onKeyDown={event => keys(event, i)}>
              <RoleIcon size={23} aria-hidden="true" /><span><strong>{item.title}</strong><small>{item.short}</small></span><span className="terminal-role-node" aria-hidden="true" />
            </button>;
          })}
        </div>
        {perspectives.map((item, i) => {
          const view = showResults ? resultPerspectives[i]! : item;
          return <div key={item.id} role="tabpanel" id={`${tabGroup}-${item.id}-panel`} aria-labelledby={`${tabGroup}-${item.id}`} tabIndex={0} hidden={i !== active} className="terminal-role-panel">
            {i === active && <>
              <div className="terminal-role-copy" key={`copy-${view.seat}`}>
                <p className="terminal-story-context"><bdi>{indexLabel(i)} / 03</bdi> {item.title}</p>
                <h3>{view.heading}</h3><p>{view.text.split(/([0-9]+%)/).map((part, index) => index % 2 ? <bdi dir="ltr" key={index}>{part}</bdi> : part)}</p>
                <ul>{view.facts.map(fact => <li key={fact}><span className="terminal-story-cross" aria-hidden="true" />{fact}</li>)}</ul>
              </div>
              <figure className="terminal-role-figure" key={`media-${view.seat}`}>
                <div><ProductCapture seat={view.seat} label={view.mediaLabel} /></div>
                <figcaption><span>{view.mediaLabel}</span><span>بيانات تجريبية</span></figcaption>
              </figure>
            </>}
          </div>;
        })}
      </div>
    </div>
  </section>;
}
