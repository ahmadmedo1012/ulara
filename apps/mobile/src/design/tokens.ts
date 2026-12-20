/** Runtime Terminal seats share the generated web/mobile palette. Keep the
 * established public API and motion/type/spacing scale for existing screens;
 * old color key names remain aliases so role and status behavior is unchanged.
 */
import {
  WORLD_CONTROL_H,
  WORLD_PRESS_TRAVEL,
  WORLD_TOUCH,
  worldMotion,
  worldRadius,
  worldType,
} from "@/brand/world";
import { ds as sharedPalette, statusTones as sharedStatusTones } from "./tokens.generated";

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
  /** Label ink on an `accentHover` fill, independently paired in both themes. */
  accentHoverFg: string;
  accentInk: string;
  accentSoft: string;
  accentStrong: string;
  accentFg: string;
  primary: string;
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
  /** Legacy info keys; links use accentInk instead. */
  royal: string;
  royalSoft: string;
  ok: string;
  okSoft: string;
  danger: string;
  dangerSoft: string;
  /** Legacy compatibility key for the deeper action rung. */
  amberDeep: string;
  /** The decorative shape palette — flat ORIGINAL art, never text. */
  shapes: { peach: string; mint: string; lilac: string; sky: string; sun: string; ink: string };
}

function terminalPalette(name: ThemeName): DsPalette {
  const p = sharedPalette[name];
  const tones = sharedStatusTones[name];
  return {
    ...p,
    royal: tones.sky.ink,
    royalSoft: tones.sky.bg,
    ok: tones.mint.ink,
    okSoft: tones.mint.bg,
    danger: tones.rose.ink,
    dangerSoft: tones.rose.bg,
    amberDeep: p.accentHover,
    // Compatibility aliases for existing illustrative surfaces, not status keys.
    shapes: {
      peach: tones.copper.bg, mint: tones.mint.bg, lilac: tones.grey.bg,
      sky: tones.sky.bg, sun: tones.yellow.bg, ink: p.text,
    },
  };
}

export const ds: Record<ThemeName, DsPalette> = {
  light: terminalPalette("light"),
  dark: terminalPalette("dark"),
};

/** Terminal seat roles kept separate from the legacy radius ladder. */
export const terminalNativeRadius = { control: 8, media: 12, card: 24 } as const;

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

/** Status names still feed the existing notification and attendance mapping. */
export const statusTones: Record<ThemeName, Record<StatusToneName, StatusTone>> = sharedStatusTones;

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
