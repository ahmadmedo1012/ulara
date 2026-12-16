/**
 * stage.ts — r420 P1: the GSAP stage for the public showpiece surfaces
 * (landing, auth, app-download, 404/offline, mobile home). Work areas
 * (exams, grading, admin, forms) stay on the response-tier house
 * engine (lib/life, sheetConductor) — this module never mounts there.
 *
 * One registration, one Lenis sync, three matchMedia variants:
 *  · desktop fine-pointer, motion allowed — full choreography
 *  · phone/coarse — simplified pins, native-feel scroll (no Lenis
 *    smoothing is forced; the guest engine already gates coarse)
 *  · reduced-motion — NO timeline is built; callers paint the final
 *    state (opacity-only swap). Every helper below bails to that.
 *
 * Lenis sync (the documented GSAP recipe): ScrollTrigger.update on
 * lenis scroll, lenis.raf driven from gsap.ticker, lagSmoothing(0).
 * The house guest engine (sheetLenis) also advances the same Lenis
 * from the conductor clock; a duplicate raf() at the same timestamp
 * is a zero-delta no-op inside Lenis, so the two clocks compose —
 * but the ticker driver here is what keeps ScrollTrigger-bound
 * scrubs frame-locked to the smooth scroll.
 *
 * Eases are TOKENS-derived: CustomEase curves are parsed at runtime
 * from the computed --motion-ease-* values (lib/motion/tokens.ts),
 * never hand-authored literals in this file (check-life waiver seat:
 * lib/motion/stage.ts — r420: GSAP eases here are token-derived).
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { Flip } from 'gsap/Flip';
import { useGSAP } from '@gsap/react';
import { getLenis } from './sheetLenis';
import { getMotionEase } from './tokens';

let registered = false;

/** Register every plugin exactly once (idempotent, module-level). */
function registerStage(): void {
  if (registered) return;
  registered = true;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, Flip, useGSAP);
}



/** Parse «cubic-bezier(a, b, c, d)» (computed token value) → CustomEase arg. */
function bezierArg(tokenValue: string): string | null {
  const nums = tokenValue.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length !== 4) return null;
  return nums.join(',');
}

const customEasesReady = new Set<string>();

function ensureCustomEases(): void {
  registerStage();
  const wanted: Array<[string, ReturnType<typeof getMotionEase>]> = [
    ['stage-out', getMotionEase('emphasized')],
    ['stage-in-out', getMotionEase('standard')],
  ];
  for (const [name, token] of wanted) {
    if (customEasesReady.has(name)) continue;
    const arg = bezierArg(token);
    // Token read failed (no DOM / jsdom): CustomEase.create rejects
    // stock ease names, so leave it uncreated — stageEase() then
    // returns the stock string directly. Never throws. (r420 fix:
    // the jsdom funnel suite died on create(name, 'power3.out').)
    if (arg) { CustomEase.create(name, arg); customEasesReady.add(name); }
  }
}

/** The token-derived ease names scenes animate with. */
export function stageEase(name: 'out' | 'inOut' = 'out'): string {
  ensureCustomEases();
  const custom = name === 'out' ? 'stage-out' : 'stage-in-out';
  return customEasesReady.has(custom) ? custom : name === 'out' ? 'power3.out' : 'power2.inOut';
}

export function stageReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function stageFinePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches
  );
}

/**
 * Wire the house guest Lenis to ScrollTrigger + the gsap ticker.
 * Returns a cleanup fn. No-op without a live Lenis (reduced-motion,
 * coarse pointers, tests) — ScrollTrigger then rides native scroll.
 *
 * r439 — the pump SLEEPS with the glide (the conductor's wake/sleep
 * contract, mirrored): the previous pump held `lenis.raf` on the
 * gsap.ticker for the page's whole lifetime, which kept the ticker
 * (and its per-frame tick) awake on an IDLE landing — the measured
 * idle page held ~2 awake chains forever (gsap._tick + ScrollTrigger's
 * _rafBugFix), against the doctrine's «an idle page holds zero awake
 * frames». The pump now attaches on Lenis scroll (the glide) and
 * detaches the first frame Lenis reports idle — exactly the
 * sheetLenis driver's discipline. ScrollTrigger-bound scrubs stay
 * frame-locked: ScrollTrigger.update() rides the Lenis scroll event,
 * which fires per driven frame; scrub tweens with a smoothing duration
 * wake the gsap ticker themselves while they play. GSAP's own
 * _rafBugFix chain (an empty keep-alive rAF, shared with every other
 * chain in the same frame batch) remains — an internal GSAP seat whose
 * removal (ScrollTrigger.disable) would force a full refresh on wake. */
let stageSynced = false;
let tickerPump: ((time: number) => void) | null = null;

function pumpLenis(time: number): void {
  const lenis = getLenis();
  if (!lenis) {
    sleepTickerPump();
    return;
  }
  lenis.raf(time * 1000);
  if (!lenis.isScrolling) sleepTickerPump();
}

function wakeTickerPump(): void {
  if (tickerPump) return;
  tickerPump = pumpLenis;
  gsap.ticker.add(pumpLenis);
}

function sleepTickerPump(): void {
  if (!tickerPump) return;
  gsap.ticker.remove(tickerPump);
  tickerPump = null;
}

export function syncStageScroll(): () => void {
  registerStage();
  ensureCustomEases();
  gsap.ticker.lagSmoothing(0);
  if (stageSynced) return () => undefined;
  const lenis = getLenis();
  if (!lenis) return () => undefined;
  stageSynced = true;
  const onScroll = () => {
    ScrollTrigger.update();
    wakeTickerPump();
  };
  lenis.on('scroll', onScroll);
  /* start ASLEEP — the conductor's driver pumps Lenis during the glide;
     this pump only needs to exist while that glide is live. */
  ScrollTrigger.refresh();
  return () => {
    stageSynced = false;
    lenis.off('scroll', onScroll);
    sleepTickerPump();
  };
}

/**
 * matchMedia variants for a scene. `desktop` gets the full pin/scrub
 * choreography; `phone` gets the simplified native-scroll variant;
 * `reduced` must paint the finished still (no hidden content).
 */
export function stageMatchMedia(
  scene: (ctx: { isDesktop: boolean; isPhone: boolean }) => void,
): () => void {
  registerStage();
  const mm = gsap.matchMedia();
  mm.add(
    {
      desktop: '(min-width: 992px) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
      phone: '(max-width: 991px) and (prefers-reduced-motion: no-preference)',
      reduced: '(prefers-reduced-motion: reduce)',
    },
    (ctx) => {
      if (ctx.conditions?.reduced) return undefined;
      return scene({ isDesktop: Boolean(ctx.conditions?.desktop), isPhone: Boolean(ctx.conditions?.phone) });
    },
  );
  return () => mm.revert();
}

/**
 * Word-masked headline split (Arabic-safe: WORDS only, never chars —
 * letter splitting would break joining). r427: the split rides GSAP's
 * aria:'auto' — the split words carry aria-hidden and the TARGET keeps
 * its accessible name (aria-label = the original text) — the previous
 * 'hidden' erased every split heading from the a11y tree (seven section
 * titles + the hero lines went silent for assistive tech, and LH's
 * heading-order read h1→h3 skips where the h2s used to be).
 * Returns the instance; callers revert() on unmount (useGSAP does).
 */
export function splitStageWords(target: Element): SplitText {
  registerStage();
  return new SplitText(target, {
    type: 'words',
    mask: 'words',
    wordsClass: 'stage-w',
    aria: 'auto',
  });
}

export { gsap, ScrollTrigger, useGSAP };

/* Register on import: scenes create ScrollTrigger tweens as their
   first GSAP act, before any helper runs — registration must already
   have happened (and must survive jsdom, where helpers bail). */
registerStage();
