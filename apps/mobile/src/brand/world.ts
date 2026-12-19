/**
 * Native adapters for the world contract. Operational colors come from the
 * generated shared roles. The legacy amber, status-fill and art families are
 * distinct, and RN-specific layout, alpha and elevation recipes stay here.
 */
import type { ViewStyle } from "react-native";
import { operationalColors } from "../design/tokens.generated";

const { light, dark } = operationalColors;

// These translucent decorative dividers deliberately do not stand in for a
// control boundary. Until they have shared roles, mirror the CSS alpha pairs.
function worldPalette(
  roles: (typeof operationalColors)[keyof typeof operationalColors],
  line: string,
  lineStrong: string,
) {
  return {
    paper: roles.opCanvas,
    paper2: roles.opInset,
    paper3: roles.opRecess,
    surface: roles.opPanel,
    surface2: roles.opRaised,
    ink: roles.opInk,
    ink2: roles.opSecondary,
    ink3: roles.opMuted,
    line,
    lineStrong,
  } as const;
}

export const worldLight = worldPalette(light, "rgba(23, 42, 84, 0.10)", "rgba(23, 42, 84, 0.17)");
export const worldDark = worldPalette(dark, "rgba(214, 226, 255, 0.11)", "rgba(214, 226, 255, 0.19)");

// ── the signals ─────────────────────────────────────────────────────────────

/** Legacy editorial amber. Use the operational warning pair for warnings. */
export const worldAmber = {
  light: "#fa3600",
  deep: "#a32400",
  soft: "#fde0d6",
  /** The dark theme's lifted amber (contract dark values). */
  dark: "#f15534",
  deepDark: "#fa3600",
  softDark: "#2a1510",
  // Editorial text/hover are separate from the pressed amber fill.
  textLight: "#a32400",
  textDark: "#ff8a5c",
  hoverLight: "#a32400",
  hoverDark: "#ff9e78",
  onFill: "#121212",
} as const;

/** World aliases for link, action hover, selection and the on-action label. */
export const worldRoyal = {
  light: light.opAction,
  deep: light.opActionHover,
  soft: light.opSelected,
  onFill: light.opOnAction,
  dark: dark.opAction,
  deepDark: dark.opActionHover,
  softDark: dark.opSelected,
  onFillDark: dark.opOnAction,
} as const;

export const worldOk = {
  light: "#1F8F5F",
  soft: "#DDF3E8",
  dark: "#5CCB98",
  softDark: "#123626",
} as const;

export const worldDanger = {
  light: "#C23A3A",
  soft: "#FBE3E1",
  dark: "#F0807F",
  softDark: "#3D1D1D",
} as const;

/** The decorative shape palette — flat ORIGINAL shape art ONLY, never text. */
export const worldShapes = {
  peach: "#DFE7FF",
  mint: "#e2e2d9",
  lilac: "#DFE7FF",
  sky: "#E4E9FF",
  sun: "#FDE8C4",
  ink: "#10192B",
} as const;

// ── the radius ladder ───────────────────────────────────────────────────────

/** --w-r-* in dp. Cards = lg (22) · inputs = md (16) · sheets/panels = xl (32). */
export const worldRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 32,
  pill: 9999,
} as const;

// ── the spacing rungs (4dp base) ────────────────────────────────────────────

export const worldSpacing = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 24,
  s6: 32,
  s7: 48,
  s8: 64,
  s9: 96,
  s10: 128,
} as const;

// ── the type scale (Arabic leading is generous on purpose) ──────────────────

/**
 * Phone-width values of the contract's fluid scale (the clamp() lower
 * bounds; larger widths on the web scale up — native density makes the
 * floors the right ladder for phones and tablets alike). Leading is the
 * contract ratio, rounded to whole dp.
 */
export const worldType = {
  caption: { size: 13, lh: 22 }, // 13px / 1.7
  body: { size: 16, lh: 29 }, // 16px / 1.8
  lead: { size: 19, lh: 32 }, // 19px / 1.7
  h4: { size: 22, lh: 32 }, // 22px / 1.45
  h3: { size: 28, lh: 39 }, // 28px / 1.4
  /** The app-frame masthead rung (--w-fs-masthead, contract r401):
   *  clamp(28px, 2.4vw, 34px) — at phone widths the clamp sits on its
   *  28px floor with leading 1.35 → 38dp, the same cell the h2 rung
   *  occupies natively. Kept as its own seat so the ladder tracks the
   *  contract name for name. */
  masthead: { size: 28, lh: 38 },
  h2: { size: 28, lh: 38 }, // clamp(28px, 3.4vw, 40px) / 1.35
  h1: { size: 34, lh: 44 }, // clamp(2.125rem, 5vw, 3.5rem) / 1.3
  display: { size: 44, lh: 57 }, // clamp(2.75rem, 7.5vw, 5.5rem) / 1.3
} as const;

// ── the elevation ladder (RN adaptors) ──────────────────────────────────────

/** A multi-layer CSS box-shadow flattened to the ONE dominant layer RN can
 *  paint (RN has no spread / no stacking); the flattening keeps the CSS
 *  layer's offset, blur and ink, with opacity tuned to compensate the
 *  missing secondary layer. Elevation rides along for Android. */
export interface WorldShadow {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
}

export const worldShadows = {
  light: {
    1: { shadowColor: "#282828", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.16, shadowRadius: 18, elevation: 3 },
    2: { shadowColor: "#282828", shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.24, shadowRadius: 36, elevation: 8 },
    3: { shadowColor: "#282828", shadowOffset: { width: 0, height: 30 }, shadowOpacity: 0.3, shadowRadius: 60, elevation: 14 },
  },
  dark: {
    1: { shadowColor: "#000000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.55, shadowRadius: 18, elevation: 5 },
    2: { shadowColor: "#000000", shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.62, shadowRadius: 36, elevation: 10 },
    3: { shadowColor: "#000000", shadowOffset: { width: 0, height: 30 }, shadowOpacity: 0.72, shadowRadius: 60, elevation: 16 },
  },
} as const satisfies Record<"light" | "dark", Record<1 | 2 | 3, WorldShadow>>;

// ── motion: ONE family ───────────────────────────────────────────────────────

export const worldMotion = {
  easeOut: [0.22, 1, 0.36, 1] as const,
  easeInOut: [0.65, 0, 0.35, 1] as const,
  /** Press release ONLY (the one sanctioned overshoot). */
  easeSpring: [0.34, 1.56, 0.64, 1] as const,
  instant: 90,
  fast: 160,
  base: 260,
  slow: 420,
  scene: 700,
} as const;

/** Reduce-motion twin: every duration collapses to 1ms, travel to 0. */
export const worldMotionReduced = {
  instant: 1,
  fast: 1,
  base: 1,
  slow: 1,
  scene: 1,
  pressTravel: 0,
} as const;

// ── the tactile press system (RN adaptor of --w-press-*) ────────────────────

/**
 * The CSS recipe paints THREE stacked ideas — an inner top light, a bottom
 * inset edge, and a soft drop. RN flattens this to: (a) the pill's own
 * bottom border = the inset edge, (b) a drop shadow around the pill,
 * (c) a 1px ring border on the ink/accent buttons. `edge` is the border
 * color; `ring` the 1px outline tint (transparent when the fill is its own
 * ring); `drop` the resting shadow; `dropDown` the pressed shadow.
 */
export interface WorldPressRecipe {
  edge: string;
  ring: string;
  topLight: string;
  drop: WorldShadow;
  dropDown: WorldShadow;
}

export const worldPress = {
  light: {
    /** The royal button, with the native tactile edge. */
    primary: {
      edge: "rgba(0, 0, 0, 0.45)",
      ring: worldRoyal.light,
      topLight: "rgba(255, 255, 255, 0.16)",
      drop: { shadowColor: "#282828", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.24, shadowRadius: 16, elevation: 5 },
      dropDown: { shadowColor: "#282828", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.28, shadowRadius: 8, elevation: 3 },
    },
    /** The legacy editorial amber button. */
    accent: {
      edge: "#c43e16",
      ring: "#c43e16",
      topLight: "rgba(255, 255, 255, 0.35)",
      drop: { shadowColor: "#c43e16", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.26, shadowRadius: 16, elevation: 5 },
      dropDown: { shadowColor: "#c43e16", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 3 },
    },
    /** The quiet white button — the secondary. */
    quiet: {
      edge: worldLight.line,
      ring: worldLight.lineStrong,
      topLight: "transparent",
      drop: { shadowColor: "#282828", shadowOffset: { width: 0, height: 7 }, shadowOpacity: 0.18, shadowRadius: 16, elevation: 3 },
      dropDown: { shadowColor: "#282828", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 8, elevation: 2 },
    },
  },
  dark: {
    primary: {
      edge: "rgba(0, 0, 0, 0.55)",
      ring: worldRoyal.dark,
      topLight: "rgba(255, 255, 255, 0.5)",
      drop: { shadowColor: "#000000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.6, shadowRadius: 18, elevation: 6 },
      dropDown: { shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.55, shadowRadius: 8, elevation: 3 },
    },
    accent: {
      edge: "#c43e16",
      ring: "#c43e16",
      topLight: "rgba(255, 255, 255, 0.35)",
      drop: { shadowColor: "#fa3600", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 18, elevation: 6 },
      dropDown: { shadowColor: "#fa3600", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.36, shadowRadius: 8, elevation: 3 },
    },
    quiet: {
      edge: worldDark.line,
      ring: worldDark.lineStrong,
      topLight: "transparent",
      drop: { shadowColor: "#000000", shadowOffset: { width: 0, height: 9 }, shadowOpacity: 0.5, shadowRadius: 18, elevation: 4 },
      dropDown: { shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.45, shadowRadius: 8, elevation: 2 },
    },
  },
} as const satisfies Record<"light" | "dark", Record<"primary" | "accent" | "quiet", WorldPressRecipe>>;

/** Press travel in dp — the button physically moves DOWN this far. */
export const WORLD_PRESS_TRAVEL = 2;

/** The resting edge thickness; presses thin it to `WORLD_EDGE_DOWN`. */
export const WORLD_EDGE = 3;
export const WORLD_EDGE_DOWN = 1;

// ── focus + targets ──────────────────────────────────────────────────────────

/** The one focus affordance: a paper gap + royal ring. RN paints this as
 *  `accessibilityFocus` systems glow; the web export renders the CSS ring.
 *  `focusRingStyle` is for the few custom-focus surfaces. */
export const worldFocusRing = {
  royal: worldRoyal.light,
  royalDark: worldRoyal.dark,
  style: { borderWidth: 2, borderColor: worldRoyal.light, borderRadius: worldRadius.md } as ViewStyle,
};

export const WORLD_TOUCH = 44;
export const WORLD_CONTROL_H = 48;

/** The reward metal text rungs (gold family, ≥ 4.5:1 on card + paper). */
export const GOLD_INK_LIGHT = "#8A4E05";
export const GOLD_INK_DARK = "#FCD34D";

export const worldContractVersion = 2;
