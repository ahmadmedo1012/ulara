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
    bg: "#F3F1E9",
    surface: "#FFFFFF",
    surfaceHover: "#E3DED0",
    overlay: "#FFFFFF",
    text: "#121212",
    textSecondary: "#5E5649",
    textMuted: "#6A6157",
    textFaint: "#68604F",
    accent: "#C82924",
    accentHover: "#A8221E",
    accentHoverFg: "#FFFFFF",
    accentInk: "#C82924",
    accentSoft: "#F7DBD9",
    accentStrong: "#8F1D19",
    accentFg: "#FFFFFF",
    primary: "#C82924",
    primaryFg: "#FFFFFF",
    border: "#D8D1C2",
    rule: "#D8D1C2",
    gold: "#AE9C74",
    goldInk: "#7A5600",
    dangerFg: "#FFFFFF",
    onSurface: "#121212",
    onSurfaceMuted: "#6A6157",
  },
  dark: {
    bg: "#121212",
    surface: "#1D1D1D",
    surfaceHover: "#252525",
    overlay: "#1D1D1D",
    text: "#F3F1E9",
    textSecondary: "#C9C3B8",
    textMuted: "#A9A29A",
    textFaint: "#97918A",
    accent: "#E54842",
    accentHover: "#F06B65",
    accentHoverFg: "#121212",
    accentInk: "#F06B65",
    accentSoft: "#3A1F1E",
    accentStrong: "#F3F1E9",
    accentFg: "#121212",
    primary: "#E54842",
    primaryFg: "#121212",
    border: "#3A3A3C",
    rule: "#3A3A3C",
    gold: "#AE9C74",
    goldInk: "#E0CFA6",
    dangerFg: "#121212",
    onSurface: "#F3F1E9",
    onSurfaceMuted: "#A9A29A",
  },
};

export const statusTones = {
  light: {
    mint: { bg: "#DFF3E6", ink: "#116938", deep: "#0B4726" },
    yellow: { bg: "#FBF0CC", ink: "#7A5600", deep: "#523A00" },
    rose: { bg: "#F9E0DD", ink: "#B3261E", deep: "#8A1B15" },
    sky: { bg: "#DDEDF8", ink: "#135D94", deep: "#0C3F66" },
    lavender: { bg: "#EDE7F7", ink: "#6B4FA8", deep: "#412F6E" },
    copper: { bg: "#FAE5DC", ink: "#A8522F", deep: "#6F2F17" },
    grey: { bg: "#EDE9E0", ink: "#5E5649", deep: "#2A2420" },
  },
  dark: {
    mint: { bg: "#16362E", ink: "#97F3AD", deep: "#C9F7D8" },
    yellow: { bg: "#3A2F1A", ink: "#FBEB7F", deep: "#F7E7B0" },
    rose: { bg: "#3B2320", ink: "#FF8A7A", deep: "#FFD0C9" },
    sky: { bg: "#1D3045", ink: "#63C6F8", deep: "#B9E4FC" },
    lavender: { bg: "#2A2350", ink: "#B49BF5", deep: "#DED2FF" },
    copper: { bg: "#3E2320", ink: "#FF9B7C", deep: "#FFC8B8" },
    grey: { bg: "#2B2B2B", ink: "#B9B3A8", deep: "#DCD8CE" },
  },
};

export const tierColors = {
  BRONZE: "#A9744A",
  SILVER: "#8E8A80",
  GOLD: "#AE9C74",
  PLATINUM: "#C82924",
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
