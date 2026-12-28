import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpLeft } from 'lucide-react';
import { Icon } from '../../Icon';
import { ROUTES } from '../../../lib/routes';
import { Notch } from './TerminalChrome';
import { CampusPhoto, CampusPhotoCredit } from '../r453/CampusPhoto';
import { AcademicDiagram } from '../r453/AcademicDiagram';
import { TerminalJourneyArt, type JourneyScene } from './TerminalJourneyArt';
import { TERMINAL_FEATURE_STAGE_MEDIA } from '../r453/motion/timing';
import { getLenis } from '../../../lib/motion/sheetLenis';
import { useHeld } from '../r453/held/useHeld';

const ROLES = [
  { id: 'student', action: 'سجّل كطالب', title: 'الطالب', view: 'الشُّعبة وما يتاح للطالب', diagram: 'student-course', line: 'يومك الجامعي في صفحة واحدة', body: 'اعرف موعد محاضرتك التالية، افتح مواد المقرّر، سلّم واجباتك، وتابع نتائجك من حسابٍ واحد.' },
  { id: 'teacher', action: 'سجّل كمدرّس', title: 'المدرّس', view: 'من الجلسة إلى تسجيل الحضور', diagram: 'teacher-attendance', line: 'أدِر التدريس من الشُّعبة نفسها', body: 'أدر شُعبك، سجّل الحضور، وانشر مواد المقرّر والواجبات، ثم صحّح الإرسالات وسجّل النتائج.' },
  { id: 'admin', action: 'تواصل بشأن جامعتك', title: 'إدارة الجامعة', view: 'سجلّ المقرّرات في سياق المؤسّسة', diagram: 'admin-course', line: 'رؤية واحدة لأعمال الجامعة', body: 'اربط المقرّرات والطلاب وأعضاء هيئة التدريس، وتابع عمليات التسجيل والتقارير المؤسسية في نفس المكان.' },
] as const;
function SectionHead({ id, label, children }: { id: string; label?: string; children: ReactNode }) {
  return <div className="tl-section-head" data-terminal-arrival="rule">
    {label && <p className="tl-kicker tl-mono">{label}</p>}
    <h2 id={id} data-terminal-reveal>{children}</h2>
  </div>;
}

export function EntryPaths() {
  const [active, setActive] = useState(0);
  const held = useHeld(ROLES.length, setActive);
  return <div ref={held.wrap} id="pillars" className="tl-held tl-held--entries" data-terminal-section="S3" data-terminal-surface="light">
  <section ref={held.stage} className="tl-band tl-entries tl-held__stage" aria-labelledby="tl-entry-title">
    <div className="tl-frame">
      <SectionHead id="tl-entry-title" label="مسارات البداية">ابدأ من العمل الذي تقوم به.</SectionHead>
      <div className="tl-entry-grid" data-held-anchor>
        {ROLES.map((role, i) => <div key={role.id} className="tl-entry-seat"><article id={role.id === 'admin' ? 'institutions' : `entry-${role.id}`} className="terminal-card tl-entry" data-held-fit data-terminal-arrival="card" data-current={active === i || undefined}>
          <p className="tl-kicker tl-mono"><bdi>0{i + 1}</bdi><span>{role.title}</span><span className="tl-entry-cross" aria-hidden="true">+</span></p>
          <div className="tl-entry-copy"><h3 data-terminal-reveal>{role.line}</h3><p>{role.body}</p></div>
          <figure className="tl-entry-demo">
            <div className="tl-entry-diagram"><AcademicDiagram seat={role.diagram} tone="light" /></div>
            <figcaption>{role.view}</figcaption>
          </figure>
          {role.id === 'admin'
            ? <a data-terminal-fill="lime" className="terminal-button tl-button tl-button--outline" href="#contact">{role.action} <Icon icon={ArrowUpLeft} size={16} /></a>
            : <Link data-terminal-fill="lime" className="terminal-button tl-button tl-button--outline" to={ROUTES.authRegister}>{role.action} <Icon icon={ArrowUpLeft} size={16} /></Link>}
        </article></div>)}
      </div>
    </div>
  </section>
  <div ref={held.run} className="tl-held__run" aria-hidden="true" style={{ '--tl-held-steps': ROLES.length } as CSSProperties} />
  </div>;
}

const introCopy = 'عندما يسجّل الطالب في شُعبة، يجد جدولها وموادها وواجباتها في مكان واحد. ويستخدم المدرّس الشُّعبة نفسها لتسجيل الحضور والدرجات، فيما تتابع الإدارة أعمال المؤسسة وفق صلاحياتها.';

/** Stays on screen while scrolling lights its words. */
function HeldReading({ id, section, surface, children }: { id?: string; section: string; surface: 'light' | 'dark'; children: (stage: RefObject<HTMLElement>) => ReactNode }) {
  const held = useHeld(2, () => undefined);
  return <div ref={held.wrap} id={id} className="tl-held tl-held--reading" data-terminal-section={section} data-terminal-surface={surface}>
    {children(held.stage)}
    <div ref={held.run} className="tl-held__run" aria-hidden="true" style={{ '--tl-held-steps': 2 } as CSSProperties} />
  </div>;
}

export function Introduction() {
  return <HeldReading id="intro" section="S5" surface="light">{(stage) => <section ref={stage} className="tl-band tl-intro tl-held__stage" aria-labelledby="tl-intro-title">
    <Notch />
    <div className="tl-frame tl-intro-layout"><SectionHead id="tl-intro-title" label="سياق أكاديمي مشترك">شُعبة واحدة، وعمل مترابط.</SectionHead>
      <p className="tl-intro-copy" data-terminal-arrival="copy"><span className="tl-visually-hidden">{introCopy}</span><span aria-hidden="true" data-terminal-reveal>{introCopy}</span></p>
    </div>
  </section>}</HeldReading>;
}

const STEPS = [
  { title: 'نسّق الحضور والجداول', note: 'يرى الطالب جدوله، ويفتح المدرّس سجل الحضور في شعبته، وتعمل الإدارة من نفس بيانات المقرّر.', key: 'attendance', short: 'الحضور', view: 'من جلسة الشُّعبة إلى إثبات الحضور' },
  { title: 'سلّم المحاضرات والمواد', note: 'انشر المحاضرات وملفات المقرّر في مكانها، لكي يصل الطالب إلى المادة من داخل المقرّر نفسه.', key: 'materials', short: 'المواد', view: 'من الشُّعبة إلى الملفات المنشورة' },
  { title: 'أدِر الاختبارات والواجبات', note: 'حدّد المهلة، وانشر المطلوب واستقبل الإرسالات. تبقى حالة التسليم واضحة للطالب والمدرّس.', key: 'assessment', short: 'التقييم', view: 'من الواجب المنشور إلى تصحيح التسليم' },
  { title: 'حلّل الدرجات والتقارير', note: 'تابع النتائج في سياق الشُّعبة والمقرّر، واعرض مؤشرات واضحة للفرق الجامعية المصرَّح لها.', key: 'reports', short: 'التقارير', view: 'الدرجات والحضور في نطاق الشُّعبة' },
] as const satisfies readonly { title: string; note: string; key: JourneyScene; short: string; view: string }[];

export function FeatureSteps() {
  const [active, setActive] = useState(0);
  const [manualStatus, setManualStatus] = useState('');
  const band = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const track = band.current;
    if (!track) return;
    const sync = () => {
      if (!window.matchMedia(TERMINAL_FEATURE_STAGE_MEDIA).matches) return;
      const highlighted = track.querySelector<HTMLElement>('[data-terminal-step][data-terminal-active]');
      if (highlighted) setActive(Number(highlighted.dataset.terminalStep));
    };
    const observer = new MutationObserver(sync);
    observer.observe(track, { attributes: true, subtree: true, attributeFilter: ['data-terminal-active'] });
    sync();
    return () => observer.disconnect();
  }, []);
  // Where the wide pinned layout is off, scrolling steps through the held section.
  const held = useHeld(STEPS.length, setActive, TERMINAL_FEATURE_STAGE_MEDIA);
  const choose = (next: number) => {
    setActive(next);
    setManualStatus(STEPS[next]?.title ?? '');
    if (!band.current) return;
    if (!matchMedia(TERMINAL_FEATURE_STAGE_MEDIA).matches) { held.jumpTo(next); return; }
    const box = band.current.getBoundingClientRect();
    const y = window.scrollY + box.top + Math.max(0, box.height - innerHeight) * (next + .2) / STEPS.length;
    const engine = getLenis();
    if (engine) engine.scrollTo(y, { immediate: true });
    else window.scrollTo({ top: y, behavior: 'instant' });
  };
  return <div ref={held.wrap} id="journey" className="tl-held">
  <section ref={(node) => { band.current = node; held.stage.current = node; }} className="tl-band tl-feature-band tl-held__stage" data-terminal-section="S6" data-terminal-surface="light" data-terminal-pins aria-labelledby="tl-feature-title">
    <div className="tl-frame tl-feature-layout" data-held-anchor data-held-fit>
      <div className="tl-feature-visual" data-held-fit>
        <div className="tl-feature-frames">
          {STEPS.map((item, i) => <div className="tl-feature-frame" key={item.key} data-current={active === i} aria-hidden={active !== i || undefined}>
            <TerminalJourneyArt scene={item.key} />
          </div>)}
        </div>
      </div>
      <div className="tl-feature-copy">
        <h2 className="tl-feature-tour-label" id="tl-feature-title"><span aria-hidden="true" />خطوات العمل على أُلارا</h2>
        <div className="tl-step-track" role="group" aria-label="الخطوات">{STEPS.map((item, i) => <button key={item.title} type="button" data-terminal-step={i} aria-label={`0${i + 1}، ${item.title}`} aria-pressed={active === i} onClick={() => choose(i)}><bdi>0{i + 1}</bdi><span>{item.short}</span></button>)}</div>
        <div className="tl-feature-progress" aria-hidden="true" style={{ '--tl-step-progress': (active + 1) / STEPS.length } as CSSProperties} />
        {/* Reserve the longest frame at this text size, so the controls do not jump. */}
        <article>{STEPS.map((step, i) => <div
          key={step.key} className={active === i ? 'tl-feature-copy-step' : 'tl-feature-copy-inactive'} aria-hidden={active !== i || undefined}
        >
          <p className="tl-kicker tl-mono"><bdi>0{i + 1} / 0{STEPS.length}</bdi></p>
          <h3>{step.title}</h3><p className="tl-feature-description">{step.note}</p>
          <p className="tl-feature-evidence"><span aria-hidden="true">+</span><span>{step.view}</span></p>
        </div>)}</article>
        <p className="tl-visually-hidden" role="status">{manualStatus}</p>
        <div className="tl-feature-actions"><div><button type="button" aria-label="الخطوة السابقة" disabled={active === 0} onClick={() => choose(active - 1)}><Icon icon={ArrowRight} size={20} /></button><button type="button" aria-label="الخطوة التالية" disabled={active === STEPS.length - 1} onClick={() => choose(active + 1)}><Icon icon={ArrowLeft} size={20} /></button></div><Link data-terminal-fill="lime" className="terminal-button tl-button tl-button--outline" to={ROUTES.authRegister}>ابنِ المنظومة التي تحتاجها</Link></div>
      </div>
    </div>
  </section>
  <div ref={held.run} className="tl-held__run" aria-hidden="true" style={{ '--tl-held-steps': STEPS.length } as CSSProperties} />
  </div>;
}

export function Statement() {
  return <HeldReading section="S8" surface="dark">{(stage) => <section ref={stage} className="tl-statement tl-held__stage" aria-labelledby="tl-statement-title">
    <div className="tl-statement-media" aria-hidden="true"><div className="tl-statement-parallax" data-terminal-parallax><CampusPhoto /></div></div>
    <div className="tl-frame tl-statement-copy" data-terminal-arrival="copy"><p className="tl-kicker tl-mono">ما نعمل من أجله</p><h2 id="tl-statement-title" data-terminal-reveal="dark">عمل جامعي أقل تشتّتًا، من موعد المحاضرة إلى تسجيل الدرجة.</h2><p className="tl-mono tl-statement-author"><span aria-hidden="true">+</span> فريق أُلارا</p></div>
    <div className="tl-statement-credit"><CampusPhotoCredit /></div>
  </section>}</HeldReading>;
}
