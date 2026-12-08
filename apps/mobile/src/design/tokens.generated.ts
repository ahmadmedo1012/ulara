/**
 * tokens.generated.ts — GENERATED FILE — DO NOT EDIT BY HAND.
 * Source of truth: shared/design-tokens.json (R326 M0.4).
 * Regen (repo root): npm run tokens:build · Gate: npm run tokens:check
 *
 * The MOBILE half of the shared design-system set. The typed public surface
 * (DsPalette · StatusTone · the toneFor* mappers) lives in ./tokens,
 * which re-exports this data — every existing import keeps working.
 */

export const ds = {
  light: {
    bg: "#FBF6EC",
    surface: "#FFFFFF",
    surfaceHover: "#F4ECDC",
    overlay: "#FFFFFF",
    text: "#1E1A3C",
    textSecondary: "#4B4768",
    textMuted: "#66627F",
    textFaint: "#66627F",
    accent: "#F29A1F",
    accentHover: "#B8680A",
    accentHoverFg: "#1E1A3C",
    accentInk: "#8A4E05",
    accentSoft: "#FDE8C4",
    accentStrong: "#8A4E05",
    accentFg: "#1E1A3C",
    primary: "#F29A1F",
    primaryFg: "#1E1A3C",
    border: "#E5E0DA",
    rule: "#E5E0DA",
    gold: "#B8680A",
    goldInk: "#8A4E05",
    dangerFg: "#FFFFFF",
    onSurface: "#1E1A3C",
    onSurfaceMuted: "#66627F",
  },
  dark: {
    bg: "#141126",
    surface: "#1F1A3A",
    surfaceHover: "#1B1733",
    overlay: "#1F1A3A",
    text: "#F5EFE2",
    textSecondary: "#CFC8D8",
    textMuted: "#9A94B3",
    textFaint: "#9A94B3",
    accent: "#F5A93A",
    accentHover: "#C9801A",
    accentHoverFg: "#1E1A3C",
    accentInk: "#F29A1F",
    accentSoft: "#3A2A10",
    accentStrong: "#F29A1F",
    accentFg: "#1E1A3C",
    primary: "#F5A93A",
    primaryFg: "#1E1A3C",
    border: "#2F2C3D",
    rule: "#2F2C3D",
    gold: "#C9801A",
    goldInk: "#F29A1F",
    dangerFg: "#141126",
    onSurface: "#F5EFE2",
    onSurfaceMuted: "#9A94B3",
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
  BRONZE: "#A9744A",
  SILVER: "#8E8A80",
  GOLD: "#C9801A",
  PLATINUM: "#F29A1F",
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
  micro: 120,
  fast: 200,
  base: 320,
  slow: 480,
  slower: 720,
  cinema: 1200,
  sheetExit: 280,
  guestReveal: 480,
} as const;

export const dsEase = [0.2, 0.7, 0.1, 1] as const;

// radius: the r369 soft ladder (shared JSON is the source of truth).
export const radius = {
  "xs": 8,
  "sm": 10,
  "md": 14,
  "lg": 16,
  "xl": 20,
  "2xl": 24,
  "3xl": 28,
  "full": 9999,
  none: 8, // back-compat alias (= xs) for the pre-r369 call sites
} as const;

export const touchFloor = 48;
