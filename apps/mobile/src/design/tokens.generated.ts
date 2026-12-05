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
    bg: "#F6F0E4",
    surface: "#EFE7D6",
    surfaceHover: "#EAE0CC",
    overlay: "#FAF6EE",
    text: "#0E1020",
    textSecondary: "#51556B",
    textMuted: "#5B5F75",
    textFaint: "#5B5F75",
    accent: "#1E3FD0",
    accentHover: "#1631A8",
    accentHoverFg: "#F6F0E4",
    accentInk: "#1E3FD0",
    accentSoft: "#DCE3FB",
    accentStrong: "#0F2378",
    accentFg: "#F6F0E4",
    primary: "#1E3FD0",
    primaryFg: "#F6F0E4",
    border: "#D8D0BE",
    rule: "#D8D0BE",
    gold: "#C9A24B",
    goldInk: "#7A5A12",
    dangerFg: "#F6F0E4",
    onSurface: "#0E1020",
    onSurfaceMuted: "#5B5F75",
  },
  dark: {
    bg: "#0B0D1A",
    surface: "#11142A",
    surfaceHover: "#181C38",
    overlay: "#11142A",
    text: "#F1EADB",
    textSecondary: "#B8B6C6",
    textMuted: "#B8B6C6",
    textFaint: "#8B8DA8",
    accent: "#6F8DFF",
    accentHover: "#8CA5FF",
    accentHoverFg: "#0B0D1A",
    accentInk: "#6F8DFF",
    accentSoft: "#1B2554",
    accentStrong: "#D4DEFF",
    accentFg: "#0B0D1A",
    primary: "#6F8DFF",
    primaryFg: "#0B0D1A",
    border: "#2B315E",
    rule: "#2B315E",
    gold: "#D8B65A",
    goldInk: "#D8B65A",
    dangerFg: "#0B0D1A",
    onSurface: "#F1EADB",
    onSurfaceMuted: "#B8B6C6",
  },
};

export const statusTones = {
  light: {
    mint: { bg: "#DFF0E8", ink: "#1F7A55", deep: "#135238" },
    yellow: { bg: "#F4EBD6", ink: "#875A08", deep: "#5E3D05" },
    rose: { bg: "#F7E2DE", ink: "#C23B22", deep: "#B2321B" },
    sky: { bg: "#DCE3FB", ink: "#1E3FD0", deep: "#0F2378" },
    lavender: { bg: "#EAE6F7", ink: "#5643A8", deep: "#2D2166" },
    copper: { bg: "#F4E8D4", ink: "#9A6A12", deep: "#664509" },
    grey: { bg: "#EBE5D8", ink: "#5B5F75", deep: "#23263D" },
  },
  dark: {
    mint: { bg: "#122B24", ink: "#5AD4A4", deep: "#5AD4A4" },
    yellow: { bg: "#2E2514", ink: "#D8B65A", deep: "#D8B65A" },
    rose: { bg: "#361A18", ink: "#FF6B4F", deep: "#FF9B87" },
    sky: { bg: "#18224D", ink: "#6F8DFF", deep: "#C9D6FF" },
    lavender: { bg: "#1F1D3D", ink: "#A696F2", deep: "#DED6FF" },
    copper: { bg: "#2E2414", ink: "#D8B65A", deep: "#F3DF9E" },
    grey: { bg: "#181C38", ink: "#B8B6C6", deep: "#F1EADB" },
  },
};

export const tierColors = {
  BRONZE: "#9A6A12",
  SILVER: "#646880",
  GOLD: "#C9A24B",
  PLATINUM: "#1E3FD0",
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
