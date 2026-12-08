/**
 * index.ts — the RN brand system's single public surface (R326 M0.4).
 *
 * The port of frontend/src/brand/index.ts — the SAME frozen contract:
 *
 *   export type LogoVariant = 'lockup' | 'mark' | 'wordmark' | 'stacked';
 *   export type LogoTone = 'auto' | 'ink' | 'paper' | 'mono' (+ retired aliases);
 *   export function Logo(props: { variant?; size?; tone?; testID? });
 *
 * Geometry (mark · lockups · wordmark sheets) is internal and shared
 * byte-identical with the web (enforced by npm run tokens:check); the
 * renderer in ./Logo is the only platform code.
 *
 * R341 (lead): MarkVesselLayer / MarkStarLayer (./layers) — the
 * mark as two separately-animatable layers for animated seats (the
 * Boot loader). The MARK_* geometry stays internal (logo-gate §3);
 * animated seats consume these components, never the constants.
 */
export type { LogoVariant, LogoTone } from "./Logo";
export { Logo } from "./Logo";
export {
  MarkVesselLayer,
  AnimatedMarkVesselLayer,
  MarkStarLayer,
  STAR_CENTER_FRACTION,
} from "./layers";

/* LIFE CONTRACT v1 — the mobile mirror (life.ts, lane 4's contract file).
 * The same physics the web LIFE contract springs use (stiffness/damping/
 * mass), the same stagger and manners. Screens consume these seats —
 * never hand-rolled configs — so one action feels identical web and app. */
export { springs, springConfig, life, enter } from "./life";
export type { SpringName } from "./life";

