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
// r444 entry-diet: gsap/Flip was registered here but NEVER called anywhere
// in src/ (the only Flip-API surface would be Flip.from/to; the house FLIP
// list life is lib/life/flip.ts — WAAPI, no gsap). The import rode the
// landing chunk as dead weight (~52 KB raw / ~13 KB gz of the route's
// 76.8 KB gz). Removed with zero behavior change — every choreography
// below uses ScrollTrigger/SplitText/CustomEase/useGSAP only.
import { useGSAP } from '@gsap/react';
import { getLenis } from './sheetLenis';
import { getMotionEase } from './tokens';

let registered = false;

/** Register every plugin exactly once (idempotent, module-level). */
function registerStage(): void {
  if (registered) return;
  registered = true;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, useGSAP);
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
 * r440 — ONE clock for Lenis: the sheet's conductor (sheetConductor.ts)
 * already drives `lenis.raf` while a glide is live, so this sync only
 * forwards Lenis's scroll event to ScrollTrigger.update(). The former
 * gsap.ticker pump (r439) ALSO called `lenis.raf` every frame of the
 * glide — two drivers advancing the same Lenis instance in one frame
 * (2× window.scrollTo, 2× scroll events → 2× ScrollTrigger.update and
 * 2× scroll listeners per frame; measured 141 scrollTo calls across
 * ~90 frames). ScrollTrigger-bound scrubs stay frame-locked because
 * ScrollTrigger.update() rides the Lenis scroll event, which fires per
 * conductor-driven frame; scrub tweens with a smoothing duration wake
 * the gsap ticker themselves while they play.
 */
let stageSynced = false;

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
  };
  lenis.on('scroll', onScroll);
  ScrollTrigger.refresh();
  return () => {
    stageSynced = false;
    lenis.off('scroll', onScroll);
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
    // Decorative twins already have a complete accessible text source.
    aria: target.getAttribute('aria-hidden') === 'true' ? 'none' : 'auto',
  });
}

export { gsap, ScrollTrigger, useGSAP };

/* Register on import: scenes create ScrollTrigger tweens as their
   first GSAP act, before any helper runs — registration must already
   have happened (and must survive jsdom, where helpers bail). */
registerStage();
