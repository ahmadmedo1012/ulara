/**
 * WelcomeGate — the first-scene welcome panel (Phase 3, §5.3).
 *
 * A non-blocking paper plate over the portal: the audio opt-in, the enter
 * action and the skip to the semantic document. Nothing here is a wall — the
 * keyboard, wheel and the header CTA all continue past it.
 */
import { useEffect, type ReactNode } from 'react';
import { PerlinBorder } from './PerlinBorder';

export interface WelcomeGateProps {
  title: string;
  caption: string;
  audioPrompt: string;
  audioYes: string;
  audioNo: string;
  enterHint: string;
  audioPrompted: boolean;
  onAudio: (yes: boolean) => void;
  onEnter: () => void;
  onSkip: () => void;
  skipLabel: string;
  children?: ReactNode;
}

export function WelcomeGate({
  title,
  caption,
  audioPrompt,
  audioYes,
  audioNo,
  enterHint,
  audioPrompted,
  onAudio,
  onEnter,
  onSkip,
  skipLabel,
  children,
}: WelcomeGateProps) {
  /* §5.3: the gate is dismissed by the reader's first intent — wheel,
     Enter or Escape — not only by its own buttons. */
  useEffect(() => {
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && !['Enter', 'Escape'].includes(event.key)) return;
      onSkip();
    };
    window.addEventListener('wheel', close, { passive: true });
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('wheel', close);
      window.removeEventListener('keydown', close);
    };
  }, [onSkip]);

  return (
    <div className="exp-welcome" role="group" aria-label={title}>
      <PerlinBorder seed={3} />
      <div className="exp-welcome-body">
        <p className="exp-welcome-kicker">{caption}</p>
        {children}
        {!audioPrompted ? (
          <div className="exp-audio-gate" role="group" aria-label={audioPrompt}>
            <span>{audioPrompt}</span>
            <button type="button" className="exp-btn-primary" onClick={() => onAudio(true)}>
              {audioYes}
            </button>
            <button type="button" className="exp-btn-ghost" onClick={() => onAudio(false)}>
              {audioNo}
            </button>
          </div>
        ) : (
          <button type="button" className="exp-btn-primary" onClick={onEnter}>
            {enterHint}
          </button>
        )}
        <button type="button" className="exp-welcome-skip" onClick={onSkip}>
          {skipLabel}
        </button>
      </div>
    </div>
  );
}
