import { useRef } from 'react';
import { CampusScene } from '../r453/CampusScene';
import { useTerminalHeroProgress } from '../r453/motion';
import { Icon } from '../../Icon';
import { ArrowDown } from 'lucide-react';

const STORY = [
  'أعدنا ابتكار الحياة الجامعية، من بوابة الحرم إلى قاعة الدرس.',
  'منصة ذكية تحوّل المسافة بين الطالب ومحاضرته…',
  'إلى منظومة واحدة مترابطة، تعمل تلقائيًا.',
] as const;

/** Owns the CSS pin. The asset receives progress, not DOM/timeline access. */
export function TerminalHero() {
  const chapter = useRef<HTMLElement>(null);
  const progress = useTerminalHeroProgress(chapter);
  return <section id="hero" className="tl-hero" data-terminal-section="S1" data-terminal-surface="dark" data-terminal-hero ref={chapter} aria-labelledby="tl-hero-title">
    <div className="tl-hero-stage" data-terminal-scene>
      <div className="tl-hero-art" aria-hidden="true"><CampusScene progress={progress} /></div>
      <div className="tl-hero-shade" aria-hidden="true" />
      <div className="tl-hero-coordinate tl-mono" aria-hidden="true" dir="ltr"><span>ULARA / CAMPUS SYSTEM</span><span>01 — 03</span></div>
      <div className="tl-hero-titles tl-frame">
        <h1 id="tl-hero-title" className="tl-visually-hidden">{STORY.join(' ')}</h1>
        {STORY.map((line, i) => <div key={line} data-terminal-hero-title data-active={String(i === 0)} className="tl-hero-line" aria-hidden="true">{line}</div>)}
      </div>
      <a className="tl-explore tl-mono" href="#product"><span className="tl-explore-bar" aria-hidden="true" />مرّر للاستكشاف <Icon icon={ArrowDown} size={15} /></a>
    </div>
  </section>;
}
