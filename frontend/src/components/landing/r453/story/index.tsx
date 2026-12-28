import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import { useHeld } from '../held/useHeld';
import { ArrowLeft, ArrowRight, Building2, CalendarCheck2, ChartNoAxesColumn, ClipboardList, FolderOpen, GraduationCap, Layers3, LockKeyhole, Network, Presentation, ScanLine } from 'lucide-react';
import { getLenis } from '../../../../lib/motion/sheetLenis';
import { StoryDrawing } from './StoryDrawing';
import { chapterAt, chapterPosition, chapterDiagrams, chapters, demoCourse, perspectives, resultPerspectives } from './story-data';
import './terminal-story.css';

const PINNED = '(min-width: 900px) and (min-height: 650px) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const icons = { structure: Network, course: Layers3, attendance: CalendarCheck2, materials: FolderOpen, assessment: ClipboardList, results: ChartNoAxesColumn };
const roleScopes = { student: 'حساب الطالب وحده', teacher: 'الشُّعبة المكلّف بتدريسها', admin: 'المؤسّسة، وفق الصلاحيات' } as const;
const roleIcons = { student: GraduationCap, teacher: Presentation, admin: Building2 };
const indexLabel = (index: number) => String(index + 1).padStart(2, '0');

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
  const progressRail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [selectedView, setSelectedView] = useState<Partial<Record<(typeof chapters)[number]['id'], number>>>({});
  const manual = useRef(0);
  // Where the wide pinned layout is off, scrolling steps through the held stage.
  const held = useHeld(chapters.length, (step) => { manual.current = step; setActive(step); }, PINNED);
  const track = held.wrap;
  const stage = held.stage as RefObject<HTMLDivElement>;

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
    if (!window.matchMedia(PINNED).matches) { held.jumpTo(index); return; }
    const box = bounds();
    if (!box) return;
    const top = box.start + box.length * chapterPosition(index);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(top, { immediate: true });
    else window.scrollTo({ top, behavior: 'instant' });
  }

  const chapter = chapters[active]!;
  const ChapterIcon = icons[chapter.icon];
  const views = chapterDiagrams[chapter.id];
  const viewIndex = selectedView[chapter.id] ?? 0;
  const view = views?.[viewIndex];
  const seat = view?.seat ?? chapter.seat;
  const mediaLabel = view?.mediaLabel ?? chapter.mediaLabel;
  return <section id="university-lifecycle" className="terminal-story terminal-lifecycle" dir="rtl" data-terminal-section="S7A" data-terminal-surface="dark" aria-labelledby={heading}>
    <Notch />
    <div className="terminal-shell">
      <header className="terminal-story-heading" data-terminal-arrival="rule">
        <p className="terminal-story-kicker"><span className="terminal-story-cross" aria-hidden="true" /> رحلة المقرّر <bdi>S7A</bdi></p>
        <h2 id={heading}>من بداية الفصل إلى إعلان النتيجة</h2>
        <p>نتتبّع مقرّرًا واحدًا عبر ست محطّات: من مكانه في هيكل الجامعة إلى نتائج طلابه.</p>
      </header>
      <div className="terminal-story-track tl-held" ref={track}>
        <div className="terminal-story-stage tl-held__stage" ref={stage} data-story-chapter={chapter.id}>
          <CourseKey room={chapter.id === 'attendance'} />
          <div className="terminal-story-timeline" data-held-anchor ref={progressRail} style={{ '--story-step': (active + 1) / chapters.length } as CSSProperties}>
            <span className="terminal-story-progress" aria-hidden="true" />
            <div className="terminal-story-chapters" role="group" aria-label="محطّات رحلة المقرّر">
              {chapters.map((item, i) => <button type="button" key={item.id} data-step={i < active ? 'passed' : i === active ? 'current' : 'next'} aria-label={`${indexLabel(i)} ${item.short}`} aria-pressed={i === active} onClick={() => choose(i)}>
                <bdi>{indexLabel(i)}</bdi><span>{item.short}</span><i aria-hidden="true" />
              </button>)}
            </div>
          </div>
          <div className="terminal-story-layout" data-held-fit>
            <article className="terminal-story-copy">
              <div className="terminal-story-counter" aria-hidden="true"><bdi>{indexLabel(active)}</bdi><span><bdi>/ 06</bdi></span></div>
              <div className="terminal-story-copy-in" key={chapter.id}>
                <p className="terminal-story-context"><ChapterIcon size={17} aria-hidden="true" />{chapter.context}</p>
                <h3>{chapter.title}</h3>
                <p>{chapter.text}</p>
                <div className="terminal-story-flow"><span>{chapter.from}</span><ArrowLeft size={15} aria-hidden="true" /><span>{chapter.to}</span></div>
              </div>
              <div className="terminal-story-arrows" role="group" aria-label="التنقّل بين المحطّات">
                <button type="button" aria-label="المحطّة السابقة" disabled={active === 0} onClick={() => choose(active - 1)}><ArrowRight size={17} aria-hidden="true" /><span>السّابقة</span></button>
                <button type="button" aria-label="المحطّة التالية" disabled={active === chapters.length - 1} onClick={() => choose(active + 1)}><span>التّالية</span><ArrowLeft size={17} aria-hidden="true" /></button>
              </div>
            </article>
            <figure className="terminal-story-figure">
              <div className="terminal-story-board">
                <div className="terminal-story-board-top">
                  <span className="terminal-story-cross" aria-hidden="true" />
                  {views && <div className="terminal-story-view-toggle" role="group" aria-label="مناظير هذه المحطّة">
                    {views.map((item, i) => <button type="button" key={item.seat} aria-pressed={viewIndex === i} onClick={() => setSelectedView(previous => ({ ...previous, [chapter.id]: i }))}>{item.name}</button>)}
                  </div>}
                  <bdi>{demoCourse.code} / {indexLabel(active)}</bdi>
                </div>
                <div className="terminal-story-board-plate">
                  <StoryDrawing key={seat} seat={seat} />
                </div>
              </div>
              <figcaption>{mediaLabel}</figcaption>
            </figure>
          </div>
        </div>
        <div ref={held.run} className="tl-held__run" aria-hidden="true" style={{ '--tl-held-steps': chapters.length } as CSSProperties} />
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
  // Scrolling walks every role through the course, then through its results.
  const held = useHeld(perspectives.length * 2, (step) => {
    setActive(step % perspectives.length);
    setShowResults(step >= perspectives.length);
  });
  const stepOf = (index: number, results: boolean) => index + (results ? perspectives.length : 0);
  const chooseRole = (index: number) => { setActive(index); held.jumpTo(stepOf(index, showResults)); };
  const chooseMode = (results: boolean) => { setShowResults(results); held.jumpTo(stepOf(active, results)); };

  function keys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = perspectives.length - 1;
    else if (event.key === 'ArrowLeft') next = (index + 1) % perspectives.length;
    else if (event.key === 'ArrowRight') next = (index + perspectives.length - 1) % perspectives.length;
    else return;
    event.preventDefault();
    chooseRole(next);
    tabs.current[next]?.focus({ preventScroll: true });
  }

  return <div ref={held.wrap} id="connected-roles" className="tl-held" data-terminal-section="S7B" data-terminal-surface="light">
  <section ref={held.stage} className="terminal-story terminal-story-roles tl-held__stage" dir="rtl" aria-labelledby={heading}>
    <Notch />
    <div className="terminal-shell">
      <header className="terminal-story-heading" data-terminal-arrival="rule">
        <p className="terminal-story-kicker"><span className="terminal-story-cross" aria-hidden="true" /> الأدوار المتّصلة <bdi>S7B</bdi></p>
        <h2 id={heading}>كلّ دور يرى ما يحتاجه</h2>
        <p>شُعبة واحدة من المقرّر نفسه: الطالب يتعلّم، والمدرّس يدير التدريس، والإدارة تنظّم تقديمه. لكلّ دور واجهته وصلاحياته.</p>
      </header>
      <div className="terminal-role-board" data-role-focus={role.id}>
        <p className="terminal-role-shared">السياق الأكاديمي المشترك</p>
        <CourseKey role />
        <div className="terminal-role-connect" aria-hidden="true">
          <svg viewBox="0 0 900 84" preserveAspectRatio="none">
            <path data-line="student" pathLength="1" d="M450 0V18L477 43H729L750 64V84" />
            <path data-line="teacher" pathLength="1" d="M450 0V84" />
            <path data-line="admin" pathLength="1" d="M450 0V18L423 43H171L150 64V84" />
          </svg>
        </div>
        <div className="terminal-role-modes" data-held-anchor role="group" aria-label="نشاط المقرّر المشترك">
          <button type="button" aria-pressed={!showResults} onClick={() => chooseMode(false)}>داخل المقرّر</button>
          <button type="button" aria-pressed={showResults} onClick={() => chooseMode(true)}>النتائج والتقارير</button>
        </div>
        <div className="terminal-role-tabs" role="tablist" aria-label="وجهات النظر حول المقرّر">
          {perspectives.map((item, i) => {
            const RoleIcon = roleIcons[item.id];
            return <button type="button" role="tab" key={item.id} ref={element => { tabs.current[i] = element; }} id={`${tabGroup}-${item.id}`} aria-controls={`${tabGroup}-${item.id}-panel`}
              aria-selected={i === active} tabIndex={i === active ? 0 : -1} onClick={() => chooseRole(i)} onKeyDown={event => keys(event, i)}>
              <RoleIcon size={23} aria-hidden="true" /><span><strong>{item.title}</strong><small>{item.short}</small></span><span className="terminal-role-node" aria-hidden="true" />
            </button>;
          })}
        </div>
        {perspectives.map((item, i) => {
          const view = showResults ? resultPerspectives[i]! : item;
          return <div key={item.id} role="tabpanel" id={`${tabGroup}-${item.id}-panel`} aria-labelledby={`${tabGroup}-${item.id}`} tabIndex={0} hidden={i !== active} data-held-fit className="terminal-role-panel">
            {i === active && <>
              <div className="terminal-role-copy" key={`copy-${view.seat}`}>
                <p className="terminal-story-context"><bdi>{indexLabel(i)} / 03</bdi> {item.title}</p>
                <h3>{view.heading}</h3><p>{view.text}</p>
                <p className="terminal-role-scope"><LockKeyhole size={16} aria-hidden="true" /><span>نطاق الوصول:</span> {roleScopes[item.id]}</p>
                <ul>{view.facts.map(fact => <li key={fact}><span className="terminal-story-cross" aria-hidden="true" />{fact}</li>)}</ul>
              </div>
              <figure className="terminal-role-figure" key={`media-${view.seat}`}>
                <div><StoryDrawing seat={view.seat} role /></div>
                <figcaption>{view.mediaLabel}</figcaption>
              </figure>
            </>}
          </div>;
        })}
      </div>
    </div>
  </section>
  <div ref={held.run} className="tl-held__run" aria-hidden="true" style={{ '--tl-held-steps': perspectives.length * 2 } as CSSProperties} />
  </div>;
}
