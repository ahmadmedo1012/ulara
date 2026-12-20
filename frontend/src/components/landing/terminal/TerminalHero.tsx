import { useRef } from 'react';
import { CampusScene } from '../r453/CampusScene';
import { useTerminalHeroProgress } from '../r453/motion';
import { Icon } from '../../Icon';
import { ArrowDown } from 'lucide-react';

const ACTS = [
  {
    label: 'البنية الأكاديمية', title: 'هكذا تُبنى الجامعة', still: .245,
    detail: 'من الجامعة إلى الكلّية والقسم، ومن البرنامج إلى المقرّر الذي يدرسه الطالب.',
    drawing: 'تنتقل الرسمة من مباني الحرم إلى مخطّط قاعة تدريس مرتبطة بالمقرّر.',
  },
  {
    label: 'تشغيل المقرّر', title: 'هنا يبدأ عمل المقرّر', still: .56,
    detail: 'في كل شُعبة يلتقي المدرّس والطلبة. فيها الجدول والمحاضرات والحضور والمواد والواجبات والامتحانات.',
    drawing: 'ثلاث رسومات توضّح كيف تربط الشُعبة قاعة التدريس بمواعيد المحاضرات ومواد المقرّر وتسليم الواجبات وتقييمها.',
  },
  {
    label: 'الأدوار والصلاحيات', title: 'أُلارا، نظام تشغيل الجامعة', still: .92,
    detail: 'للطالب نشاطه ونتائجه، وللمدرّس شُعبه، وللإدارة العمليات والتقارير وفق صلاحياتها.',
    drawing: 'تُظهر الرسمة مسار عمل طالب واحد، وحضور شُعبة مكلّف بها المدرّس، ومؤشّرات مجمّعة للإدارة في نطاقها.',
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
        {ACTS.map(({ title, label, detail, still }, i) => <div key={title} data-terminal-hero-card className="tl-hero-card" aria-hidden="true">
          <div className="tl-hero-still"><CampusScene progress={still} still /></div>
          <p className="tl-hero-plate"><bdi className="tl-mono">0{i + 1} / 03</bdi><span>{label}</span></p>
          <div data-terminal-hero-title data-active={String(i === 0)} className="tl-hero-line">{title}</div>
          <p className="tl-hero-detail" data-terminal-hero-detail>{detail}</p>
        </div>)}
      </div>
      <a className="tl-explore tl-mono" href="#product"><span className="tl-explore-bar" aria-hidden="true"><i /></span>مرّر للاستكشاف <Icon icon={ArrowDown} size={15} /></a>
    </div>
  </section>;
}
