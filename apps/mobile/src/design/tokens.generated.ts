/**
 * tokens.generated.ts — GENERATED FILE — DO NOT EDIT BY HAND.
 * Source of truth: shared/design-tokens.json (R326 M0.4).
 * Regen (repo root): npm run tokens:build · Gate: npm run tokens:check
 *
 * The MOBILE half of the shared design-system set. The typed public surface
 * (DsPalette · StatusTone · the toneFor* mappers) lives in ./tokens,
 * which re-exports this data — every existing import keeps working.
 */

export const operationalColors = {
  light: {
    opCanvas: "#F5F1E8",
    opInset: "#EEE8DB",
    opRecess: "#E8E0D1",
    opPanel: "#FFFFFF",
    opRaised: "#FBF8F1",
    opControlBorder: "#897D6C",
    opInk: "#262019",
    opSecondary: "#50473B",
    opMuted: "#655D51",
    opAction: "#2540D9",
    opActionHover: "#1B30B0",
    opOnAction: "#FFFFFF",
    opSelected: "#E4E9FF",
    opWarningInk: "#8A4E05",
    opWarningFill: "#FDE8C4",
  },
  dark: {
    opCanvas: "#131723",
    opInset: "#171E2C",
    opRecess: "#222D41",
    opPanel: "#1B2232",
    opRaised: "#222D41",
    opControlBorder: "#76869F",
    opInk: "#F5F1E8",
    opSecondary: "#D4DAE6",
    opMuted: "#ADB8CC",
    opAction: "#8AA0FF",
    opActionHover: "#A7B7FF",
    opOnAction: "#131723",
    opSelected: "#2A365E",
    opWarningInk: "#FFB55C",
    opWarningFill: "#3A2A10",
  },
} as const;

export const ds = {
  light: {
    bg: "#f5f5ed",
    surface: "#ffffff",
    surfaceHover: "#e2e2d9",
    overlay: "#ffffff",
    text: "#282828",
    textSecondary: "#414140",
    textMuted: "#626260",
    textFaint: "#72726f",
    accent: "#fa3600",
    accentHover: "#f15534",
    accentHoverFg: "#ffffff",
    accentInk: "#c43e16",
    accentSoft: "#fde0d6",
    accentStrong: "#a32400",
    accentFg: "#ffffff",
    primary: "#fa3600",
    primaryFg: "#ffffff",
    border: "#b3b3af",
    rule: "#b3b3af",
    gold: "#B8680A",
    goldInk: "#8A4E05",
    dangerFg: "#FFFFFF",
    onSurface: "#282828",
    onSurfaceMuted: "#626260",
  },
  dark: {
    bg: "#1a1a1a",
    surface: "#282828",
    surfaceHover: "#1f1f1f",
    overlay: "#282828",
    text: "#f5f5ed",
    textSecondary: "#b3b3af",
    textMuted: "#9a9a96",
    textFaint: "#9a9a96",
    accent: "#f15534",
    accentHover: "#fa3600",
    accentHoverFg: "#ffffff",
    accentInk: "#f15534",
    accentSoft: "#2a1510",
    accentStrong: "#fa3600",
    accentFg: "#ffffff",
    primary: "#f15534",
    primaryFg: "#ffffff",
    border: "#414140",
    rule: "#414140",
    gold: "#EDB74C",
    goldInk: "#FCD34D",
    dangerFg: "#141126",
    onSurface: "#f5f5ed",
    onSurfaceMuted: "#9a9a96",
  },
};

export const statusTones = {
  light: {
    mint: { bg: "#DDF3E8", ink: "#1F8F5F", deep: "#14684A" },
    yellow: { bg: "#FDE8C4", ink: "#8A4E05", deep: "#7E4704" },
    rose: { bg: "#FBE3E1", ink: "#C23A3A", deep: "#9E2F2F" },
    sky: { bg: "#E4E9FF", ink: "#2540D9", deep: "#1B2FA8" },
    lavender: { bg: "#EDE7F7", ink: "#6B4FA8", deep: "#412F6E" },
    copper: { bg: "#FDE8C4", ink: "#B8680A", deep: "#7E4704" },
    grey: { bg: "#F4ECDC", ink: "#4B4768", deep: "#1E1A3C" },
  },
  dark: {
    mint: { bg: "#123626", ink: "#5CCB98", deep: "#7FE0B4" },
    yellow: { bg: "#3A2A10", ink: "#F29A1F", deep: "#F29A1F" },
    rose: { bg: "#3D1D1D", ink: "#F0807F", deep: "#FFB3B2" },
    sky: { bg: "#232A5C", ink: "#8AA0FF", deep: "#B9C4FF" },
    lavender: { bg: "#2A2350", ink: "#B49BF5", deep: "#DED2FF" },
    copper: { bg: "#3A2A10", ink: "#F5A93A", deep: "#FFB55C" },
    grey: { bg: "#252045", ink: "#CFC8D8", deep: "#F5EFE2" },
  },
};

export const tierColors = {
  BRONZE: "#72726f",
  SILVER: "#b3b3af",
  GOLD: "#B8680A",
  PLATINUM: "#fa3600",
};

// The mobile px type ladder (Arabic 13px floor) — the web runs the
// fluid-rem ladder in tokens.css, platform-specific by design.
export const type = {
  monoXXS: 10,
  xs: 12,
  sm: 13,
  body: 14,
  bodyLg: 16,
  h4: 18,
  h3: 21,
  h2: 26,
  h1: 32,
  display: 40,
} as const;

// The spacing ladder (px-keyed — the mobile half of webRungs).
export const sp = {
  2: 2,
  4: 4,
  6: 6,
  8: 8,
  10: 10,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
  32: 32,
  40: 40,
  48: 48,
  56: 56,
  72: 72,
  96: 96,
  128: 128,
  160: 160,
  192: 192,
  240: 240,
} as const;

export const motion = {
  micro: 300,
  fast: 300,
  base: 400,
  slow: 500,
  slower: 800,
  cinema: 1200,
  sheetExit: 280,
  guestReveal: 480,
} as const;

export const dsEase = [0.23, 1, 0.32, 1] as const;

// radius: the r369 soft ladder (shared JSON is the source of truth).
export const radius = {
  "xs": 4,
  "sm": 0,
  "md": 0,
  "lg": 0,
  "xl": 0,
  "2xl": 0,
  "3xl": 0,
  "full": 9999,
  none: 4, // back-compat alias (= xs) for the pre-r369 call sites
} as const;

export const touchFloor = 48;
