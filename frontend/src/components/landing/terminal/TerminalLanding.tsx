import { useRef } from 'react';
import { R453CapabilityWall, R453ExpandableCarousel } from '../r453/engagement';
import TerminalCalculator from '../r453/sections/TerminalCalculator';
import TerminalContact from '../r453/sections/TerminalContact';
import TerminalFaq from '../r453/sections/TerminalFaq';
import { AcademicDiagram } from '../r453/AcademicDiagram';
import { TerminalConnectedRoles, TerminalLifecycleStory } from '../r453/story';
import { terminalCapabilityIcons } from '../r453/CapabilityIcons';
import { TerminalScrollChrome, useTerminalMotion } from '../r453/motion';
import { Notch, TerminalFooter, TerminalHeader } from './TerminalChrome';
import { TerminalHero } from './TerminalHero';
import { EntryPaths, FeatureSteps, Introduction, Statement } from './TerminalSections';
import '../../../styles/landing/terminal-home.css';

/** Public route composition. LandingPage owns auth redirects and route effects. */
export default function TerminalLanding() {
  const root = useRef<HTMLDivElement>(null);
  useTerminalMotion(root);
  return <div ref={root} id="top" className="terminal-shell terminal-surface-light terminal-home" dir="rtl">
    <TerminalHeader />
    <TerminalScrollChrome rootRef={root} />
    <main id="main" tabIndex={-1}>
      <TerminalHero />
      <div id="product" data-terminal-section="S2" data-terminal-surface="light"><R453CapabilityWall icons={terminalCapabilityIcons} /></div>
      <EntryPaths />
      <div className="tl-slot" data-terminal-section="S4" data-terminal-surface="dark"><Notch tone="petrol" /><TerminalCalculator /></div>
      <Introduction />
      <FeatureSteps />
      <div id="stage">
        <div id="possibilities" data-terminal-section="S7" data-terminal-surface="light">
          <R453ExpandableCarousel media={{
            student: <AcademicDiagram seat="module-student" decorative />,
            teacher: <AcademicDiagram seat="module-teacher" decorative />,
            admin: <AcademicDiagram seat="module-admin" decorative />,
            campus: <AcademicDiagram seat="module-campus" decorative />,
          }} />
        </div>
      </div>
      <TerminalLifecycleStory />
      <TerminalConnectedRoles />
      <Statement />
      <div data-terminal-section="S9" data-terminal-surface="light"><TerminalContact /></div>
      <div data-terminal-section="S10" data-terminal-surface="light"><TerminalFaq /></div>
    </main>
    <TerminalFooter />
  </div>;
}
