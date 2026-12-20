import { CustomEase } from 'gsap/CustomEase';

const curves = {
  enter: '.16,1,.3,1',
  expand: '.19,1,.22,1',
  drift: '.39,.575,.565,1',
  settle: '.075,.82,.165,1',
  fade: '0,0,.58,1',
  sweep: '.52,0,0,1',
  notch: '.67,.05,.43,1',
} as const;

const terminalEases = new Map<keyof typeof curves, ReturnType<typeof CustomEase.create>>();

export function terminalEase(name: keyof typeof curves) {
  const existing = terminalEases.get(name);
  if (existing) return existing;
  const ease = CustomEase.create(`ulara-terminal-${name}`, curves[name]);
  terminalEases.set(name, ease);
  return ease;
}

// Keep in sync with the sticky feature breakpoint in terminal-home.css.
export const TERMINAL_FEATURE_STAGE_MEDIA = '(min-width: 1120px) and (min-height: 700px) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

export const clampProgress = (value: number) => Math.max(0, Math.min(1, value));

/** Map one continuous sticky runway to three equally sized story beats. */
export function terminalStoryBeat(progress: number) {
  const playhead = clampProgress(progress) * 3;
  const index = Math.min(2, Math.floor(playhead));
  return { index, local: playhead - index };
}
