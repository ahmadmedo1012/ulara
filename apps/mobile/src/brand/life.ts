/**
 * life.ts (mobile mirror of the web LIFE CONTRACT v1) — apps/mobile/src/brand/life.ts
 * Same physics as the web springs (stiffness/damping/mass), same stagger, same manners. Lane 4 owns this file.
 */
import { FadeInDown, ReduceMotion, type WithSpringConfig } from 'react-native-reanimated';

export const springs = {
  gentle: { stiffness: 170, damping: 26, mass: 1 },
  snappy: { stiffness: 380, damping: 30, mass: 1 },
  lively: { stiffness: 240, damping: 17, mass: 1 },
} as const;
export type SpringName = keyof typeof springs;

/** withSpring config with the system reduce-motion switch honoured (jumps to the end state). */
export const springConfig = (name: SpringName = 'gentle'): WithSpringConfig => ({
  ...springs[name],
  reduceMotion: ReduceMotion.System,
});

export const life = {
  staggerMs: 48,
  staggerMaxMs: 480,
  rise: 14, // dp
  riseSm: 6,
  scaleFrom: 0.96,
  routeMs: 360,
  sharedMs: 520,
  shimmerMs: 1600,
  ambientMaxPerScreen: 2,
} as const;

/** Entrance for list/grid item i of n: rise + fade, capped stagger. Use as `entering={enter(i, n)}`. */
export const enter = (i: number, n: number, name: SpringName = 'gentle') => {
  const per = n > 1 ? Math.min(life.staggerMs, life.staggerMaxMs / (n - 1)) : 0;
  const s = springs[name];
  return FadeInDown.delay(i * per)
    .springify()
    .stiffness(s.stiffness)
    .damping(s.damping)
    .mass(s.mass)
    .reduceMotion(ReduceMotion.System);
};
