/**
 * The ds motion presets (reanimated 4.7 / worklets 0.13) — WORLD REBUILD.
 *
 * The scale is the ULARA WORLD CONTRACT family (mirrored in @/brand/world):
 * durations 90 (instant) · 160 (fast) · 260 (base) · 420 (slow) · 700
 * (scene); ONE ease-out curve cubic-bezier(0.22, 1, 0.36, 1) for entrances
 * and state changes, ease-in-out (0.65, 0, 0.35, 1) reserved for cross-
 * fades, and the spring curve (0.34, 1.56, 0.64, 1) for PRESS RELEASE
 * ONLY — the one sanctioned overshoot. Everything here imports those
 * numbers; the few values the family doesn't model (shimmer sweep,
 * indeterminate spin, stagger step) stay mobile-only below.
 *
 * Rules this module encodes (the motion-system contract):
 *   · only transform/opacity are ever animated — never layout properties;
 *   · every consumer degrades under prefers-reduced-motion (B2 rule) —
 *     the reduce-motion twin collapses every duration to 1ms;
 *   · springs for interaction, timings for state.
 */
import { Easing } from "react-native-reanimated";
import type {
  EasingFunction,
  EasingFunctionFactory,
  WithSpringConfig,
  WithTimingConfig,
} from "react-native-reanimated";
import { dsEase, motion } from "@/design/tokens";

/** Duration scale — ms. World contract rungs, mobile-only rest. */
export const durations = {
  /** 90 — micro feedback ticks (a11y focus flash · world instant). */
  micro: motion.micro,
  /** 90 — press-in settle: tactile feedback is immediate (≤100ms law). */
  press: motion.durationPress,
  /** 160 — quick state change (world fast). */
  fast: motion.fast,
  /** 260 — slide/navigation entrances (world base). */
  entrance: motion.durationNav,
  /** 160 — exits always beat entrances (world fast). */
  exit: motion.fast,
  /** 260 — the base rhythm (world base). */
  base: motion.base,
  /** 420 — slow reveal (world slow). */
  slow: motion.slow,
  /** 420 — count-ups settle on the slow rung. */
  countUp: motion.slow,
  /** 1600 — one shimmer sweep across a skeleton (LIFE CONTRACT: life.shimmerMs). */
  shimmer: 1600,
  /** 300 — idle beat between shimmer sweeps (mobile-only). */
  shimmerPause: 300,
  /** 900 — one indeterminate-ring revolution (mobile-only). */
  spin: 900,
  /** 48 — per-child stagger step (LIFE CONTRACT: life.staggerMs; the
   *  whole sequence is capped at life.staggerMaxMs — see ./entrance). */
  staggerStep: 48,
} as const;

/** Anything a reanimated config accepts as `easing`. */
export type EasingFn = EasingFunction | EasingFunctionFactory;

/** The single easing family — the world ease-out leads everywhere. */
export const easings = {
  /** cubic-bezier(0.22, 1, 0.36, 1) — THE world ease-out (the ds curve). */
  ds: Easing.bezier(dsEase[0], dsEase[1], dsEase[2], dsEase[3]),
  /** for content that settles into place (alias of the world curve). */
  outCubic: Easing.bezier(dsEase[0], dsEase[1], dsEase[2], dsEase[3]),
  /** cubic-bezier(0.65, 0, 0.35, 1) — symmetric; reserved for cross-fades. */
  inOutCubic: Easing.bezier(0.65, 0, 0.35, 1),
  /** cubic-bezier(0.34, 1.56, 0.64, 1) — PRESS RELEASE ONLY (the one overshoot). */
  spring: Easing.bezier(0.34, 1.56, 0.64, 1),
  /** mechanical loops only (shimmer, indeterminate spin). */
  linear: Easing.linear,
} as const satisfies Record<string, EasingFn>;

/**
 * Spring configs — interaction physics. Physical parameters (mass/damping/
 * stiffness), not duration+ratio: press feedback must feel the same whether
 * it travels 2% or 10%. These are the APP's press springs (the world tactile
 * recipe); the LIFE CONTRACT's surface physics (entrances, sheets, toasts,
 * layout settle) live in @/brand/life (the web contract's gentle/snappy/
 * lively) — one action feels the same on web and in the app.
 */
export const springs = {
  /** touch feedback — press RELEASE only: ≈90ms settle with the world
   *  spring's visible overshoot (cubic-bezier(0.34, 1.56, 0.64, 1)). */
  snappy: { mass: 0.55, damping: 13, stiffness: 420, overshootClamping: false },
  /** the general-purpose spring — cards, sheets, values. */
  default: { mass: 1, damping: 24, stiffness: 280, overshootClamping: false },
  /** large surfaces and hero moves — heavy, unhurried. */
  gentle: { mass: 1.1, damping: 30, stiffness: 170, overshootClamping: false },
} as const satisfies Record<string, WithSpringConfig>;

/** Timing config builder — the default curve is the ds ease. */
export function timing(duration: number, easingFn: EasingFn = easings.ds): WithTimingConfig {
  return { duration, easing: easingFn };
}

/** The ds press state. The tactile BUTTON owns `travel` (a 2dp physical
 *  ride down + the spring release — the world press recipe); rows, chips
 *  and cards keep the quick scale dip + fade. */
export const pressFeedback = {
  /** quick dip for cards/rows/tiles (buttons ride travel instead). */
  scale: 0.98,
  opacity: 0.92,
  /** the world tactile recipe: the control physically travels 2dp down. */
  travel: 2,
  /** text links, chips and bare rows: no scale, a clear fade. */
  linkOpacity: 0.6,
} as const;

/**
 * Native-stack screen transition. The platform default (Android: slide/zoom)
 * is real travel; with the OS "reduce motion" setting on it becomes a plain
 * cross-fade (iOS already does this natively; Android does not).
 */
export function stackAnimation(reduced: boolean): "default" | "fade" {
  return reduced ? "fade" : "default";
}

/** Local clamp (reanimated's `clamp` is a worklet util — jest-mocked to a
 *  no-op, so components keep their own plain-JS one for render paths). */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
