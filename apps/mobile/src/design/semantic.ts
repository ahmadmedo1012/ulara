/**
 * Screen roles for the runtime palette. Operational actions and warning text
 * are shared with web; legacy amber and native solid status colors are not
 * substitutes for either role. Card owns elevation; hairlines only frame it.
 */
import { StyleSheet, type ViewStyle } from "react-native";
import { ds, operationalColors, statusTones, type StatusTone, type ThemeName } from "./tokens";

// ── status seats ───────────────────────────────────────────────────────────

/** A feedback tone's three seats: solid UI, tinted ground, AA text ink. */
export interface StatusSeat {
  /** Saturated tone — borders, icons, solid fills (not body text). */
  fill: string;
  /** Tinted ground — wells, badges, banners. */
  soft: string;
  /** AA-safe ink for text on surface/sunken grounds. */
  ink: string;
}

function statusSeat(tone: StatusTone): StatusSeat {
  // fill = the saturated family ink; soft = its tinted ground; ink = the
  // family `deep` rung, which is the AAA text tier in BOTH themes (dark
  // deep is the light tint, so status text keeps its contrast there too).
  return { fill: tone.ink, soft: tone.bg, ink: tone.deep };
}

// ── the semantic color seats ───────────────────────────────────────────────

export interface SemanticColors {
  /** Page ground. */
  surface: string;
  /** Cards, sheets, popovers — one surface step up + hairline frame. */
  surfaceElevated: string;
  /** Sunken wells — inset fields, progress tracks, code grounds. */
  sunken: string;
  /** Tinted selection ground, not the solid action fill. */
  selected: string;
  /** Primary action and its paired foreground (also safe on hover). */
  action: { fill: string; hover: string; onFill: string };
  /** Primary ink — headings, values. */
  textPrimary: string;
  /** Secondary ink — supporting copy, labels. */
  textSecondary: string;
  /** Tertiary ink — metadata, timestamps. */
  textTertiary: string;
  /** Legacy editorial amber; prefer action for a primary operation. */
  accent: string;
  /** AA text ink on an editorial ground, not the amber fill. */
  accentInk: string;
  /** Tinted editorial ground. */
  accentSoft: string;
  /** Label ink on the legacy amber fill. */
  accentFg: string;
  /** Success feedback (mint family). */
  success: StatusSeat;
  /** Warning feedback (yellow family). */
  warning: StatusSeat;
  /** Danger/destructive feedback (rose family). */
  danger: StatusSeat;
}

export function semanticColorsFor(name: ThemeName): SemanticColors {
  const p = ds[name];
  const t = statusTones[name];
  return {
    surface: p.bg,
    surfaceElevated: p.surface,
    sunken: p.surfaceHover,
    selected: operationalColors[name].opSelected,
    action: { fill: p.primary, hover: p.primaryHover, onFill: p.primaryFg },
    textPrimary: p.text,
    textSecondary: p.textSecondary,
    textTertiary: p.textMuted,
    accent: p.accent,
    accentInk: p.accentInk,
    accentSoft: p.accentSoft,
    accentFg: p.accentFg,
    success: statusSeat(t.mint),
    warning: statusSeat(t.yellow),
    danger: statusSeat(t.rose),
  };
}

// ── hairline presets — elevation without shadows ──────────────────────────

export interface Hairlines {
  /** Card/well frame — the thinnest physical line (≈0.5pt @2x). */
  border: ViewStyle;
  /** Strong 1px rule — section breaks, sheet frames. */
  borderStrong: ViewStyle;
  /** Separator FILL (height, not a border width). */
  separator: ViewStyle;
}

export function hairlinesFor(name: ThemeName): Hairlines {
  const p = ds[name];
  return {
    border: { borderWidth: StyleSheet.hairlineWidth, borderColor: p.border },
    borderStrong: { borderWidth: 1, borderColor: p.rule },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: p.border },
  };
}

// ── the bundle theme.tsx serves additively ────────────────────────────────

export interface SemanticTheme {
  name: ThemeName;
  colors: SemanticColors;
  hairlines: Hairlines;
}

export function semanticThemeFor(name: ThemeName): SemanticTheme {
  return { name, colors: semanticColorsFor(name), hairlines: hairlinesFor(name) };
}

/** Ad-hoc elevation keys — licensed ONLY on the card tier (r396); anywhere
 *  else they are the divergence this constant makes greppable. */
export const SHADOW_KEYS = [
  "shadowColor",
  "shadowOffset",
  "shadowOpacity",
  "shadowRadius",
  "elevation",
] as const;
