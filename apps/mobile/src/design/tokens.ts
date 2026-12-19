/** Native palette: shared operational roles + explicitly separate legacy art and feedback. */
import {
  GOLD_INK_DARK,
  GOLD_INK_LIGHT,
  WORLD_CONTROL_H,
  WORLD_PRESS_TRAVEL,
  WORLD_TOUCH,
  worldAmber,
  worldDanger,
  worldDark,
  worldLight,
  worldMotion,
  worldOk,
  worldRadius,
  worldRoyal,
  worldShapes,
  worldType,
} from "@/brand/world";
import { operationalColors } from "./tokens.generated";

export { operationalColors };

export type ThemeName = "light" | "dark";

export interface DsPalette {
  bg: string;
  surface: string;
  surfaceHover: string;
  overlay: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentHover: string;
  /** Label ink ON an `accentHover` fill — ink in both themes (the amber
   *  family is always ink-labelled; the pair clears 4.5:1 in both). */
  accentHoverFg: string;
  accentInk: string;
  accentSoft: string;
  accentStrong: string;
  accentFg: string;
  primary: string;
  primaryHover: string;
  primaryFg: string;
  border: string;
  rule: string;
  gold: string;
  goldInk: string;
  /** Label ink ON a danger fill (white light · night ink dark). */
  dangerFg: string;
  onSurface: string;
  onSurfaceMuted: string;
  /* ── additive world seats (the world rebuild) ─────────────────────────── */
  /** Royal link/focus ink. Use the explicit primary pair for solid actions. */
  royal: string;
  royalSoft: string;
  ok: string;
  okSoft: string;
  danger: string;
  dangerSoft: string;
  /** The amber family's deep rung — the tactile press edge. */
  amberDeep: string;
  /** The decorative shape palette — flat ORIGINAL art, never text. */
  shapes: { peach: string; mint: string; lilac: string; sky: string; sun: string; ink: string };
}

function paletteFor(name: ThemeName): DsPalette {
  const dark = name === "dark";
  const p = dark ? worldDark : worldLight;
  const a = worldAmber;
  const roles = operationalColors[name];
  return {
    bg: p.paper,
    surface: p.surface,
    surfaceHover: p.paper3,
    overlay: p.surface2,
    text: p.ink,
    textSecondary: p.ink2,
    textMuted: p.ink3,
    textFaint: p.ink3,
    accent: dark ? a.dark : a.light,
    accentHover: dark ? a.deepDark : a.light,
    accentHoverFg: a.onFill,
    accentInk: dark ? a.textDark : a.textLight,
    accentSoft: dark ? a.softDark : a.soft,
    accentStrong: dark ? a.dark : a.deep,
    accentFg: a.onFill,
    primary: roles.opAction,
    primaryHover: roles.opActionHover,
    primaryFg: roles.opOnAction,
    border: p.line,
    rule: p.lineStrong,
    gold: dark ? a.dark : a.deep,
    goldInk: dark ? GOLD_INK_DARK : GOLD_INK_LIGHT,
    // Label on a solid destructive button, not danger ink on a tinted chip.
    dangerFg: dark ? p.paper : "#FFFFFF",
    onSurface: p.ink,
    onSurfaceMuted: p.ink2,
    royal: dark ? worldRoyal.dark : worldRoyal.light,
    royalSoft: dark ? worldRoyal.softDark : worldRoyal.soft,
    ok: dark ? worldOk.dark : worldOk.light,
    okSoft: dark ? worldOk.softDark : worldOk.soft,
    danger: dark ? worldDanger.dark : worldDanger.light,
    dangerSoft: dark ? worldDanger.softDark : worldDanger.soft,
    amberDeep: dark ? a.deepDark : a.deep,
    shapes: worldShapes,
  };
}

export const ds: Record<ThemeName, DsPalette> = { light: paletteFor("light"), dark: paletteFor("dark") };

export interface StatusTone {
  bg: string;
  ink: string;
  deep: string;
}

export type StatusToneName =
  | "mint"
  | "yellow"
  | "rose"
  | "sky"
  | "lavender"
  | "copper"
  | "grey";

/**
 * The tone families, re-keyed onto the world signals:
 * mint = ok · yellow = amber · rose = danger · sky = royal (info) ·
 * lavender/copper = the lilac/peach shape families at AA text rungs ·
 * grey = ink-on-paper. Light chips ride the `deep` (AA) text rung; dark
 * chips ride the luminous `ink`.
 */
// Retain the native solid status rungs until separate shared roles exist.
// In particular, the warning tint (opWarningFill) is not the solid icon fill.
export const statusTones: Record<ThemeName, Record<StatusToneName, StatusTone>> = {
  light: {
    mint: { bg: worldOk.soft, ink: worldOk.light, deep: "#0C5C3C" },
    yellow: { bg: operationalColors.light.opWarningFill, ink: "#B8680A", deep: operationalColors.light.opWarningInk },
    rose: { bg: worldDanger.soft, ink: worldDanger.light, deep: "#8F2323" },
    sky: { bg: "#E4E9FF", ink: "#2540D9", deep: "#1B2F94" },
    lavender: { bg: "#E9E4FA", ink: "#6B58C9", deep: "#4A3A96" },
    copper: { bg: "#FAE0D2", ink: "#A05230", deep: "#6F3517" },
    grey: { bg: "#EBE0CB", ink: "#4B4768", deep: "#2C2850" },
  },
  dark: {
    mint: { bg: worldOk.softDark, ink: worldOk.dark, deep: "#A9E8CC" },
    yellow: { bg: operationalColors.dark.opWarningFill, ink: "#F5A93A", deep: operationalColors.dark.opWarningInk },
    rose: { bg: worldDanger.softDark, ink: worldDanger.dark, deep: "#F8C4C2" },
    sky: { bg: "#232A5C", ink: "#8AA0FF", deep: "#C3CEFF" },
    lavender: { bg: "#2A2447", ink: "#C2B5F4", deep: "#E0D8FB" },
    copper: { bg: "#3A241C", ink: "#F6B7A0", deep: "#F9D4C5" },
    grey: { bg: "#252045", ink: "#9A94B3", deep: "#CFC8D8" },
  },
};

/** Semantic tone mapping for notification & attendance kinds. */
export const toneForNotificationType = (
  type: "URGENT" | "ACADEMIC" | "SYSTEM" | "SOCIAL" | string,
): StatusToneName => {
  switch (type) {
    case "URGENT":
      return "rose";
    case "ACADEMIC":
      return "sky";
    case "SOCIAL":
      return "lavender";
    case "SYSTEM":
    default:
      return "grey";
  }
};

export const toneForAttendanceStatus = (
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | string,
): StatusToneName => {
  switch (status) {
    case "PRESENT":
      return "mint";
    case "LATE":
      return "yellow";
    case "ABSENT":
      return "rose";
    case "EXCUSED":
      return "sky";
    default:
      return "grey";
  }
};

/** Gamification tier orbs — the warm metals; platinum rides royal (info). */
export const tierColors: Record<string, string> = {
  BRONZE: "#A9744A",
  SILVER: "#8E8A80",
  GOLD: "#B8680A",
  PLATINUM: "#2540D9",
};

// ---------- Typographic scale ----------
// The world contract's phone ladder with its generous Arabic leading:
// caption 13/22 · body 16/29 · lead 19/32 · h4 22/32 · h3 28/39 ·
// h2 28/38 · h1 34/44 · display 44/57. Composed roles stay additive.
export const type = {
  monoXXS: 10,
  xs: 12,
  sm: worldType.caption.size,
  body: worldType.body.size,
  bodyLg: worldType.lead.size,
  h4: worldType.h4.size,
  h3: worldType.h3.size,
  h2: worldType.h2.size,
  h1: worldType.h1.size,
  display: worldType.display.size,
  screenTitle: worldType.h1.size,
  screenTitleLh: worldType.h1.lh,
  sectionTitle: worldType.h4.size,
  statNumber: 44,
  bodyLh: worldType.body.lh,
} as const;

export type Spacing = keyof typeof sp;

// ---------- Motion ----------
// The world family: durations 90/160/260/420/700; the ONE ease-out curve.
// Legacy key names keep working — they re-key to the contract rungs.
export const motion = {
  micro: worldMotion.instant,
  fast: worldMotion.fast,
  base: worldMotion.base,
  slow: worldMotion.slow,
  slower: worldMotion.scene,
  cinema: worldMotion.scene,
  sheetExit: worldMotion.base,
  guestReveal: worldMotion.slow,
  durationPress: worldMotion.instant,
  durationNav: worldMotion.base,
} as const;

/** THE world ease-out (cubic-bezier(0.22, 1, 0.36, 1)) under its legacy name. */
export const dsEase = worldMotion.easeOut;

/** The full world motion family (easings + durations + press travel). */
export const worldEase = worldMotion;

// ---------- Radius & spacing ----------
// The world ladder: 8/12/16/22/32 + pill. Legacy 2xl/3xl keys alias xl (32)
// so every call site keeps compiling; cards must use `lg` (22).
export const radius = {
  xs: worldRadius.xs,
  sm: worldRadius.sm,
  md: worldRadius.md,
  lg: worldRadius.lg,
  xl: worldRadius.xl,
  "2xl": worldRadius.xl,
  "3xl": worldRadius.xl,
  full: worldRadius.pill,
  none: worldRadius.xs,
} as const;

// The spacing ladder — the same rungs on the world 4dp grid (the 6 and 10
// half-rungs re-key to their upper contract rungs 8 and 12).
export const sp = {
  2: 2,
  4: 4,
  6: 8,
  8: 8,
  10: 12,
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

export const touchFloor = 48;

/** World targets: 44dp touch floor, 48dp control height, 2dp press travel. */
export const worldTargets = {
  touch: WORLD_TOUCH,
  controlHeight: WORLD_CONTROL_H,
  pressTravel: WORLD_PRESS_TRAVEL,
} as const;
