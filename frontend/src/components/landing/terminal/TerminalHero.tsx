import { useRef } from 'react';
import { ArrowDown } from 'lucide-react';
import { CampusScene } from '../r453/CampusScene';
import { useTerminalHeroProgress } from '../r453/motion';
import { terminalStoryBeat } from '../r453/motion/timing';
import { Icon } from '../../Icon';

const PRODUCT_NAME = 'أُلارا،';
const PRODUCT_CATEGORY = 'نظام تشغيل الجامعة';

const ACTS = [
  {
    label: 'البنية الأكاديمية', title: 'هكذا تُبنى الجامعة', still: .259,
    detail: 'تجمع أُلارا الجداول والتدريس والتقييم والعمل الإداري في منظومة واحدة للطالب والمدرّس وإدارة الجامعة.',
    drawing: 'من الجامعة إلى الكلّية فالقسم والبرنامج والمقرّر، ثم إلى مخطّط قاعة تدريس لإحدى شُعبه.',
    flow: 'الجامعة ← المقرّر ← الشُّعبة',
    steps: [
      { at: 0, label: 'نظام واحد لأعمال الجامعة' },
      { at: .19, label: 'من الهيكل إلى قاعة الدرس', text: 'من الجامعة إلى الكلّية فالقسم والبرنامج، نتتبّع مقرّرًا واحدًا حتى نصل إلى قاعة تدريسه.' },
    ],
  },
  {
    label: 'تشغيل المقرّر', title: 'هنا يبدأ عمل المقرّر', still: .597,
    detail: 'في الشُّعبة يلتقي المدرّس والطلبة، وتبدأ المحاضرات والواجبات.',
    drawing: 'من شُعبة واحدة يتفرّع مسار مواعيد المحاضرات والحضور ومسار المواد وتسليم الواجبات. تظهر الامتحانات والدرجات، وتصل نتيجة الطالب إلى سجلّه الأكاديمي.',
    flow: 'المحاضرات والواجبات ← التقييم ← السجلّ',
    steps: [
      { at: 0, label: 'من المقرّر إلى الشُّعبة' },
      { at: .49, label: 'التدريس والتسليم', text: 'يتابع الطالب مواعيد المحاضرات ويسلّم الواجبات، وينشر المدرّس المواد ويسجّل الحضور في الشُّعبة.' },
      { at: .59, label: 'التقييم والسجلّ', text: 'تُسجَّل الدرجات بعد التقييم، وتصل نتيجة الطالب إلى سجلّه الأكاديمي.' },
    ],
  },
  {
    label: 'الأدوار والصلاحيات', title: `${PRODUCT_NAME} ${PRODUCT_CATEGORY}`, still: .981,
    detail: 'يتابع الطالب جدوله ونتائجه، ويدير المدرّس شُعبه، وتتابع الإدارة التسجيل والتقارير وفق صلاحياتها.',
    drawing: 'تتفرّع الشُّعبة إلى مسار عمل طالب واحد، وشُعبة مكلّف بها المدرّس، ومؤشّرات مجمّعة للإدارة. لا تتصل نوافذ الأدوار ببعضها.',
    flow: 'الطالب · المدرّس · إدارة الجامعة',
    steps: [
      { at: 0, label: 'مقرّر واحد، ثلاث واجهات' },
      { at: .676, label: 'الصلاحيات تحدّد ما يظهر', text: 'السياق الأكاديمي واحد، لكن ما يراه كل دور تحدّده صلاحياته.' },
      { at: .864, label: 'النتائج من الطالب إلى المؤسّسة', text: 'للطالب نتائجه وحده، وللمدرّس شُعبه، وللإدارة مؤشّرات مؤسسية ضمن صلاحياتها.' },
    ],
  },
] as const;

/** Owns the CSS pin. The asset receives progress, not DOM/timeline access. */
export function TerminalHero() {
  const chapter = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const progress = useTerminalHeroProgress(chapter);
  const active = terminalStoryBeat(progress).index;
  function visitChapter(seat: number) {
    const section = chapter.current;
    const frame = stage.current;
    if (!section || !frame) return;
    const runway = section.clientHeight - frame.clientHeight;
    if (runway <= 0) return;
    const start = window.scrollY + section.getBoundingClientRect().top;
    window.scrollTo({ top: start + runway * seat, behavior: 'instant' });
  }
  return <section id="hero" className="tl-hero" data-terminal-section="S1" data-terminal-surface="dark" data-terminal-hero ref={chapter} aria-labelledby="tl-hero-title" aria-describedby="tl-hero-description">
    <div ref={stage} className="tl-hero-stage" data-terminal-scene>
      <div className="tl-hero-art" aria-hidden="true"><CampusScene progress={progress} /></div>
      <div className="tl-hero-shade" aria-hidden="true" />
      <div className="tl-hero-coordinate tl-mono" aria-hidden="true" dir="ltr"><span>ULARA / SYSTEM ATLAS</span><span>ACTS 01–03</span></div>
      <div className="tl-hero-overlay">
        <div className="tl-hero-titles tl-frame">
          <h1 id="tl-hero-title" className="tl-visually-hidden">{ACTS[2].title}</h1>
          <div id="tl-hero-description" className="tl-visually-hidden">
            <ol>{ACTS.map(({ label, detail, drawing }) => <li key={label}>{label}: {detail} {drawing}</li>)}</ol>
          </div>
          {ACTS.map(({ title, label, detail, still, flow, steps }, i) => {
            let step: (typeof steps)[number] = steps[0];
            for (const candidate of steps) {
              if (progress >= candidate.at) step = candidate;
            }
            return <div key={title} data-terminal-hero-card={i} className="tl-hero-card" aria-hidden="true">
              <div className="tl-hero-still"><CampusScene progress={still} still /></div>
              <p className="tl-hero-plate"><bdi className="tl-mono">0{i + 1} / 03</bdi><span>{label}</span></p>
              {i === 0 && <p className="tl-hero-name"><span>{PRODUCT_NAME}</span>{' '}<span>{PRODUCT_CATEGORY}</span></p>}
              <div data-terminal-hero-title data-active={String(i === 0)} className="tl-hero-line">{title}</div>
              <div className="tl-hero-beat" key={step.at}>
                <p className="tl-hero-beat-label" data-terminal-hero-beat data-terminal-hero-opening={i === 0 && step.at === 0 ? '' : undefined}>{step.label}</p>
                <p className="tl-hero-flow">{flow}</p>
                <p className="tl-hero-detail" data-terminal-hero-detail>{'text' in step ? step.text : detail}</p>
              </div>
            </div>;
          })}
        </div>
        <div className="tl-hero-controls">
          <nav className="tl-hero-index" aria-label="فصول عرض أُلارا">
            {ACTS.map(({ label, still }, index) => {
              const number = `0${index + 1}`;
              return <button key={label} type="button" aria-label={`${number}، ${label}`} aria-current={active === index ? 'step' : undefined} onClick={() => visitChapter(still)}>
                <bdi className="tl-mono" aria-hidden="true">{number}</bdi><span aria-hidden="true">{label}</span>
              </button>;
            })}
          </nav>
          <a className="tl-explore" href="#product">مرّر للاستكشاف <Icon icon={ArrowDown} size={15} /></a>
          <div className="tl-hero-runway" aria-hidden="true"><span /><span /><span /></div>
        </div>
      </div>
    </div>
  </section>;
}
