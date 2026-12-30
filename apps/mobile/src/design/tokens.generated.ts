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
    surface: "#FFFFFF",
    surfaceHover: "#F0F0F0",
    overlay: "#F0F0F0",
    text: "#052424",
    textSecondary: "#454742",
    textMuted: "#62655E",
    textFaint: "#62655E",
    accent: "#ABFF02",
    accentHover: "#9AE500",
    accentHoverFg: "#052424",
    accentInk: "#052424",
    accentSoft: "#EBF9D3",
    accentStrong: "#052424",
    accentFg: "#052424",
    primary: "#ABFF02",
    primaryFg: "#052424",
    border: "#7F7F7F",
    rule: "#C2C2C2",
    gold: "#ABFF02",
    goldInk: "#052424",
    dangerFg: "#FFFFFF",
    onSurface: "#052424",
    onSurfaceMuted: "#62655E",
  },
  dark: {
    bg: "#052424",
    surface: "#102F2F",
    surfaceHover: "#0B2929",
    overlay: "#193535",
    text: "#FFFFFF",
    textSecondary: "#DDDDDD",
    textMuted: "#C2C2C2",
    textFaint: "#C2C2C2",
    accent: "#ABFF02",
    accentHover: "#9AE500",
    accentHoverFg: "#052424",
    accentInk: "#ABFF02",
    accentSoft: "#193C2A",
    accentStrong: "#ABFF02",
    accentFg: "#052424",
    primary: "#ABFF02",
    primaryFg: "#052424",
    border: "#C2C2C2",
    rule: "#454742",
    gold: "#ABFF02",
    goldInk: "#ABFF02",
    dangerFg: "#052424",
    onSurface: "#FFFFFF",
    onSurfaceMuted: "#C2C2C2",
  },
};

export const statusTones = {
  light: {
    mint: { bg: "#EBF9D3", ink: "#052424", deep: "#052424" },
    yellow: { bg: "#F9EDE7", ink: "#722C15", deep: "#722C15" },
    rose: { bg: "#F9EDE7", ink: "#722C15", deep: "#722C15" },
    sky: { bg: "#EBF9D3", ink: "#052424", deep: "#052424" },
    lavender: { bg: "#F0F0F0", ink: "#454742", deep: "#052424" },
    copper: { bg: "#F9EDE7", ink: "#722C15", deep: "#722C15" },
    grey: { bg: "#F0F0F0", ink: "#454742", deep: "#052424" },
  },
  dark: {
    mint: { bg: "#193C2A", ink: "#ABFF02", deep: "#ABFF02" },
    yellow: { bg: "#402B24", ink: "#FFAE93", deep: "#FFAE93" },
    rose: { bg: "#402B24", ink: "#FFAE93", deep: "#FFAE93" },
    sky: { bg: "#193C2A", ink: "#ABFF02", deep: "#ABFF02" },
    lavender: { bg: "#0B2929", ink: "#DDDDDD", deep: "#FFFFFF" },
    copper: { bg: "#402B24", ink: "#FFAE93", deep: "#FFAE93" },
    grey: { bg: "#0B2929", ink: "#DDDDDD", deep: "#FFFFFF" },
  },
};

export const tierColors = {
  BRONZE: "#62655E",
  SILVER: "#7F7F7F",
  GOLD: "#052424",
  PLATINUM: "#ABFF02",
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
  "control": 8,
  "card": 16,
  "sheet": 24,
  "xs": 4,
  "sm": 8,
  "md": 16,
  "lg": 16,
  "xl": 16,
  "2xl": 24,
  "3xl": 24,
  "full": 9999,
  none: 4, // back-compat alias (= xs) for the pre-r369 call sites
} as const;

export const touchFloor = 48;
