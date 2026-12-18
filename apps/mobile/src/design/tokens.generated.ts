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
    bg: "#FFFFFF",
    surface: "#F5F5F5",
    surfaceHover: "#F5F5F5",
    overlay: "#FFFFFF",
    text: "#0A0A0A",
    textSecondary: "#404040",
    textMuted: "#737373",
    textFaint: "#A3A3A3",
    accent: "#6A3FC4",
    accentHover: "#5B34A8",
    accentHoverFg: "#FFFFFF",
    accentInk: "#6A3FC4",
    accentSoft: "#EDE9F7",
    accentStrong: "#5B34A8",
    accentFg: "#FFFFFF",
    primary: "#6A3FC4",
    primaryFg: "#FFFFFF",
    border: "#E5E5E5",
    rule: "#E5E5E5",
    gold: "#EDB74C",
    goldInk: "#92400E",
    dangerFg: "#FFFFFF",
    onSurface: "#0A0A0A",
    onSurfaceMuted: "#737373",
  },
  dark: {
    bg: "#050505",
    surface: "#141414",
    surfaceHover: "#0A0A0A",
    overlay: "#222222",
    text: "#FFFFFF",
    textSecondary: "#D4D4D4",
    textMuted: "#A3A3A3",
    textFaint: "#737373",
    accent: "#8B63E6",
    accentHover: "#A78BFA",
    accentHoverFg: "#0A0A0A",
    accentInk: "#A78BFA",
    accentSoft: "#1E1633",
    accentStrong: "#A78BFA",
    accentFg: "#FFFFFF",
    primary: "#8B63E6",
    primaryFg: "#FFFFFF",
    border: "#262626",
    rule: "#262626",
    gold: "#EDB74C",
    goldInk: "#FCD34D",
    dangerFg: "#FFFFFF",
    onSurface: "#FFFFFF",
    onSurfaceMuted: "#A3A3A3",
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
  BRONZE: "#737373",
  SILVER: "#A3A3A3",
  GOLD: "#EDB74C",
  PLATINUM: "#8B63E6",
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
  micro: 160,
  fast: 260,
  base: 420,
  slow: 700,
  slower: 900,
  cinema: 1200,
  sheetExit: 280,
  guestReveal: 480,
} as const;

export const dsEase = [0.22, 1, 0.36, 1] as const;

// radius: the r369 soft ladder (shared JSON is the source of truth).
export const radius = {
  "xs": 8,
  "sm": 12,
  "md": 16,
  "lg": 24,
  "xl": 32,
  "2xl": 40,
  "3xl": 48,
  "full": 9999,
  none: 8, // back-compat alias (= xs) for the pre-r369 call sites
} as const;

export const touchFloor = 48;
