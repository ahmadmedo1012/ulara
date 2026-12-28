import { useRef } from 'react';
// The lower sections' styles stay in the route's sheet, in their old order, so
// only their code is deferred and the cascade does not change.
import '../r453/engagement/engagement.css';
import '../r453/sections/terminal-interactive.css';
import '../r453/academic-diagram.css';
import '../r453/story/terminal-story.css';
import { TerminalScrollChrome, useTerminalMotion } from '../r453/motion';
import { TerminalFooter, TerminalHeader } from './TerminalChrome';
import { TerminalHero } from './TerminalHero';
import { useBelowHero } from './useBelowHero';
import '../r453/campus-photo.css';
import '../../../styles/landing/terminal-home.css';


/** Public route composition. LandingPage owns auth redirects and route effects. */
export default function TerminalLanding() {
  const root = useRef<HTMLDivElement>(null);
  const BelowHero = useBelowHero();
  const ready = BelowHero !== null;
  useTerminalMotion(root, ready);
  return <div ref={root} id="top" className="terminal-shell terminal-surface-light terminal-home" dir="rtl">
    <TerminalHeader sectionsReady={ready} />
    <TerminalScrollChrome rootRef={root} />
    <main id="main" tabIndex={-1}>
      <TerminalHero />
      {BelowHero ? <BelowHero /> : <div style={{ minHeight: '100vh' }} />}
    </main>
    <TerminalFooter />
  </div>;
}
