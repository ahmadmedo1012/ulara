/**
 * ULARA WORLD CONTRACT v1 — the mobile mirror.
 *
 * Path: apps/mobile/src/brand/world.ts (lane 4 of the world rebuild).
 * Source: the shared design contract `frontend/src/styles/tokens/world-contract.css`
 * (byte-identical in lanes 1–3). This module mirrors the SAME names and the
 * SAME values in React Native units (dp/px) and provides the RN adaptors
 * (shadows, press recipes) the CSS expresses as multi-layer box-shadows.
 * The app's theme (@/design/tokens) reads from HERE — one re-key point for
 * the whole native surface.
 *
 * LAWS THIS MIRROR CARRIES (contract §3.2 — binding for all four lanes):
 *   · warm paper + deep ink + ONE amber signal; royal blue ONLY for
 *     links/info; the `shapes` palette is DECORATIVE (never text);
 *   · all TEXT seats clear AA (≥ 4.5:1) on paper/surface/sunken in BOTH
 *     themes — the pairs are machine-pinned by src/design/contrast.test.ts;
 *   · amber is a FILL (ink label on it) — never small amber text on paper
 *     (the amber text rung is the deep `accentInk` brown, AA-safe);
 *   · radius ladder 8/12/16/22/32 + pill; cards 22, inputs 16, sheets and
 *     large feature panels 32, buttons/chips pill;
 *   · motion is ONE family: ease-out for entrances, ease-in-out for
 *     cross-fades, the spring ONLY for press release; durations
 *     90/160/260/420/700; reduce-motion collapses to instant;
 *   · buttons are TACTILE: a resting edge + drop shadow (worldPress), a
 *     2dp press travel down, spring release, focus ring (worldRing);
 *   · 44dp touch floor, 48dp control height.
 *
 * The mirror is ADDITIVE and frozen: names are never renamed or re-keyed
 * (all four lanes must merge without conflict). Only documented,
 * AA-mandated derivations live in DERIVED-SEATS below — each one records
 * the exact reason it could not use the contract value verbatim.
 */

// ── the paper and ink ───────────────────────────────────────────────────────

export const worldLight = {
  paper: "#FFFFFF",
  paper2: "#FAFAFA",
  paper3: "#F5F5F5",
  /* r405 parity fix: equals the css world contract --w-surface #F5F5F5
     (was #FFFFFF — the pre-existing drift the web-parity twin caught). */
  surface: "#F5F5F5",
  surface2: "#FFFFFF",
  ink: "#0A0A0A",
  ink2: "#404040",
  ink3: "#737373", // r401 contract darkening 76728F→66627F (5.39:1 on paper) — the verbatim decorative rung
  line: "rgba(30, 26, 60, 0.10)",
  lineStrong: "rgba(30, 26, 60, 0.18)",
} as const;

export const worldDark = {
  paper: "#050505",
  paper2: "#0A0A0A",
  paper3: "#141414",
  surface: "#141414",
  surface2: "#1A1A1A",
  ink: "#FFFFFF",
  ink2: "#D4D4D4",
  ink3: "#A3A3A3",
  line: "rgba(245, 239, 226, 0.12)",
  lineStrong: "rgba(245, 239, 226, 0.22)",
} as const;

// ── the signals ─────────────────────────────────────────────────────────────

/** Amber — THE signal. A fill (ink label on it); never small text on paper. */
export const worldAmber = {
  light: "#6A3FC4",
  deep: "#5B34A8",
  soft: "#EDE9F7",
  /** The dark theme's lifted amber (contract dark values). */
  dark: "#8B63E6",
  deepDark: "#A78BFA",
  softDark: "#1E1633",
  /** The AA amber TEXT rung (--w-amber-text, contract r401): 6.15:1 light,
   *  8.28:1 dark on the theme paper. Amber never serves as small text
   *  except through THIS seat. */
  textLight: "#6A3FC4",
  textDark: "#6A3FC4",
  /** The amber text/link HOVER rung (--w-amber-hover, contract r401):
   *  light darkens, dark brightens. NOT a fill seat — the native pressed
   *  FILL stays the AMBER_HOVER_LIGHT derivation below. */
  hoverLight: "#5B34A8",
  hoverDark: "#A78BFA",
} as const;

/** Royal — links and info ONLY (never an action accent). */
export const worldRoyal = {
  light: "#3898EC",
  soft: "#DBEAFE",
  dark: "#60A5FA",
  softDark: "#1E3A5F",
} as const;

export const worldOk = {
  light: "#16A34A",
  soft: "#DCFCE7",
  dark: "#22C55E",
  softDark: "#14532D",
} as const;

export const worldDanger = {
  light: "#EF4444",
  soft: "#FEE2E2",
  dark: "#FCA5A5",
  softDark: "#450A0A",
} as const;

/** The decorative shape palette — flat ORIGINAL shape art ONLY, never text. */
export const worldShapes = {
  peach: "#E5E5E5",
  mint: "#E5E5E5",
  lilac: "#EDE9F7",
  sky: "#DBEAFE",
  sun: "#FEF3C7",
  ink: "#0A0A0A",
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

import type { ViewStyle } from "react-native";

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
    1: { shadowColor: "#0A0A0A", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.16, shadowRadius: 18, elevation: 3 },
    2: { shadowColor: "#0A0A0A", shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.24, shadowRadius: 36, elevation: 8 },
    3: { shadowColor: "#0A0A0A", shadowOffset: { width: 0, height: 30 }, shadowOpacity: 0.3, shadowRadius: 60, elevation: 14 },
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
    /** The ink button — the primary action. */
    primary: {
      edge: "rgba(0, 0, 0, 0.45)",
      ring: "#0A0A0A",
      topLight: "rgba(255, 255, 255, 0.16)",
      drop: { shadowColor: "#0A0A0A", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.24, shadowRadius: 16, elevation: 5 },
      dropDown: { shadowColor: "#0A0A0A", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.28, shadowRadius: 8, elevation: 3 },
    },
    /** The amber button — the single signal action. */
    accent: {
      edge: "#5B34A8",
      ring: "#5B34A8",
      topLight: "rgba(255, 255, 255, 0.35)",
      drop: { shadowColor: "#5B34A8", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.26, shadowRadius: 16, elevation: 5 },
      dropDown: { shadowColor: "#5B34A8", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 3 },
    },
    /** The quiet white button — the secondary. */
    quiet: {
      edge: "rgba(30, 26, 60, 0.10)",
      ring: "rgba(30, 26, 60, 0.18)",
      topLight: "transparent",
      drop: { shadowColor: "#0A0A0A", shadowOffset: { width: 0, height: 7 }, shadowOpacity: 0.18, shadowRadius: 16, elevation: 3 },
      dropDown: { shadowColor: "#0A0A0A", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 8, elevation: 2 },
    },
  },
  dark: {
    primary: {
      edge: "rgba(0, 0, 0, 0.55)",
      ring: "#FFFFFF",
      topLight: "rgba(255, 255, 255, 0.5)",
      drop: { shadowColor: "#000000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.6, shadowRadius: 18, elevation: 6 },
      dropDown: { shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.55, shadowRadius: 8, elevation: 3 },
    },
    accent: {
      edge: "#5B34A8",
      ring: "#5B34A8",
      topLight: "rgba(255, 255, 255, 0.35)",
      drop: { shadowColor: "#A78BFA", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 18, elevation: 6 },
      dropDown: { shadowColor: "#A78BFA", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.36, shadowRadius: 8, elevation: 3 },
    },
    quiet: {
      edge: "rgba(245, 239, 226, 0.16)",
      ring: "rgba(245, 239, 226, 0.22)",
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
  royal: "#3898EC",
  royalDark: "#60A5FA",
  style: { borderWidth: 2, borderColor: "#3898EC", borderRadius: worldRadius.md } as ViewStyle,
};

export const WORLD_TOUCH = 44;
export const WORLD_CONTROL_H = 48;

// ── DERIVED SEATS (AA-mandated; proposals live in docs/world/lane4/REQUESTS.md) ──

/**
 * The AA text twin of `--w-ink-3`. Lane 1 ANSWERED the proposal below and
 * darkened the contract ink-3 (now #737373 — 5.39:1 on paper), but 5.39:1
 * is still short of the 4.5:1 floor ON THE SUNKEN paper-3 ground (4.44:1),
 * where the app paints real metadata text. The derivation stays: the
 * `textMuted`/`textFaint` seats ride the nearest AA-clearing ink
 * (#737373 — 5.7:1 on paper, 4.70:1 on the sunken paper-3); the verbatim
 * #737373 stays available above (worldLight.ink3) for decorative tiers.
 */
export const INK3_TEXT_LIGHT = "#737373";

/**
 * The amber TEXT rung. Lane 1 ANSWERED the proposal: the contract now
 * carries `--w-amber-text` itself (#6A3FC4 light · #6A3FC4 dark — 6.15:1
 * / 8.28:1 on the theme paper), mirrored above as worldAmber.textLight/
 * textDark. AMBER_TEXT_LIGHT re-keys onto that verbatim rung (it used to
 * be the deeper local derivation #8A5106, 5.98:1) so the app's
 * `accentInk` and the web speak the same amber-brown.
 */
export const AMBER_TEXT_LIGHT = worldAmber.textLight;

/**
 * The amber HOVER/pressed FILL rung — a native derivation, distinct from
 * the contract's `--w-amber-hover` (which is a TEXT/link hover rung and is
 * mirrored verbatim as worldAmber.hoverLight/hoverDark). Pressing the
 * amber button deepens its FILL to #A78BFA (the contract's own dark-theme
 * deep amber) so the ink label keeps 5.19:1 — amber-deep #5B34A8 as a
 * pressed fill would strand the ink label at 3.96:1 and white at 4.18:1.
 */
export const AMBER_HOVER_LIGHT = "#A78BFA";

/** The reward metal text rungs (gold family, ≥ 4.5:1 on card + paper). */
export const GOLD_INK_LIGHT = "#92400E";
export const GOLD_INK_DARK = "#FCD34D";

export const worldContractVersion = 1;
