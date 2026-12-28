import { R453CapabilityWall, R453ExpandableCarousel } from '../r453/engagement';
import TerminalCalculator from '../r453/sections/TerminalCalculator';
import TerminalContact from '../r453/sections/TerminalContact';
import TerminalFaq from '../r453/sections/TerminalFaq';
import { AcademicDiagram } from '../r453/AcademicDiagram';
import { TerminalConnectedRoles, TerminalLifecycleStory } from '../r453/story';
import { terminalCapabilityIcons } from '../r453/CapabilityIcons';
import { Notch } from './TerminalChrome';
import { EntryPaths, FeatureSteps, Introduction, Statement } from './TerminalSections';

/** Everything under the hero, loaded after the hero has painted. */
export default function TerminalBelowHero() {
  return <>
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
  </>;
}
