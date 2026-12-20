import { useRef } from 'react';
import { CampusScene } from '../r453/CampusScene';
import { useTerminalHeroProgress } from '../r453/motion';
import { Icon } from '../../Icon';
import { ArrowDown } from 'lucide-react';

const ACTS = [
  {
    label: 'البنية الأكاديمية', title: 'هكذا تُبنى الجامعة', still: .259,
    detail: 'أُلارا نظام تشغيل الجامعة، من هيكلها إلى المقرّر الذي يدرسه الطالب.',
    drawing: 'يتفرّع الهيكل الأكاديمي، ثم يصل المقرّر إلى مخطّط قاعة تدريس من داخل الحرم.',
    beats: [{ at: .16, text: 'نتتبّع مقرّرًا واحدًا في هيكل الجامعة، حتى نصل إلى قاعة تدريسه.' }],
  },
  {
    label: 'تشغيل المقرّر', title: 'هنا يبدأ عمل المقرّر', still: .597,
    detail: 'في الشُّعبة يلتقي المدرّس والطلبة، وتبدأ المحاضرات والواجبات.',
    drawing: 'من شُعبة واحدة يتفرّع مسار مواعيد المحاضرات والحضور ومسار المواد وتسليم الواجبات. تظهر الامتحانات والدرجات، وتصل نتيجة الطالب إلى سجلّه الأكاديمي.',
    beats: [{ at: .5, text: 'من مواعيد المحاضرات والحضور إلى المواد وتسليم الواجبات.' }, { at: .565, text: 'تظهر درجات التقييم، وتصل نتيجة الطالب إلى سجلّه الأكاديمي.' }],
  },
  {
    label: 'الأدوار والصلاحيات', title: 'أُلارا، نظام تشغيل الجامعة', still: .981,
    detail: 'للطالب نشاطه ونتائجه، وللمدرّس شُعبه، وللإدارة العمليات والتقارير وفق صلاحياتها.',
    drawing: 'تتفرّع الشُّعبة إلى مسار عمل طالب واحد، وشُعبة مكلّف بها المدرّس، ومؤشّرات مجمّعة للإدارة. لا تتصل نوافذ الأدوار ببعضها.',
    beats: [{ at: .676, text: 'السياق الأكاديمي واحد، لكن ما يراه كل دور تحدّده صلاحياته.' }, { at: .893, text: 'للطالب نتائجه وحده، وللمدرّس شُعبه، وللإدارة تقارير ضمن صلاحياتها.' }],
  },
] as const;

/** Owns the CSS pin. The asset receives progress, not DOM/timeline access. */
export function TerminalHero() {
  const chapter = useRef<HTMLElement>(null);
  const progress = useTerminalHeroProgress(chapter);
  return <section id="hero" className="tl-hero" data-terminal-section="S1" data-terminal-surface="dark" data-terminal-hero ref={chapter} aria-labelledby="tl-hero-title" aria-describedby="tl-hero-description">
    <div className="tl-hero-stage" data-terminal-scene>
      <div className="tl-hero-art" aria-hidden="true"><CampusScene progress={progress} /></div>
      <div className="tl-hero-shade" aria-hidden="true" />
      <div className="tl-hero-coordinate tl-mono" aria-hidden="true" dir="ltr"><span>ULARA / SYSTEM ATLAS</span><span>ACTS 01–03</span></div>
      <div className="tl-hero-titles tl-frame">
        <h1 id="tl-hero-title" className="tl-visually-hidden">{ACTS[2].title}</h1>
        <div id="tl-hero-description" className="tl-visually-hidden">
          <ol>{ACTS.map(({ label, detail, drawing }) => <li key={label}>{label}: {detail} {drawing}</li>)}</ol>
        </div>
        {ACTS.map(({ title, label, detail, still, beats }, i) => <div key={title} data-terminal-hero-card={i} className="tl-hero-card" aria-hidden="true">
          <div className="tl-hero-still"><CampusScene progress={still} still /></div>
          <p className="tl-hero-plate"><bdi className="tl-mono">0{i + 1} / 03</bdi><span>{label}</span></p>
          <div data-terminal-hero-title data-active={String(i === 0)} className="tl-hero-line">{title}</div>
          <p className="tl-hero-detail" data-terminal-hero-detail>
            {beats.reduce<string>((line, { at, text }) => progress >= at ? text : line, detail)}
          </p>
        </div>)}
      </div>
      <a className="tl-explore tl-mono" href="#product"><span className="tl-explore-bar" aria-hidden="true"><i /></span>مرّر للاستكشاف <Icon icon={ArrowDown} size={15} /></a>
    </div>
  </section>;
}
