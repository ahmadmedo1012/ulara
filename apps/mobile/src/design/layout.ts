/**
 * r396 — THE READING COLUMN (one cap, one source).
 *
 * Before this module the tablet cap lived as a raw `maxWidth: 640` in two
 * places (the tab row and the student dashboard) and nowhere else: every
 * other screen full-bleed-stretched on an iPad or a tablet AVD, so two
 * screens of the same app disagreed about how wide a card may be. The
 * number now lives here and the shells read it, so a screen cannot opt out
 * by accident and a future change moves every surface at once.
 *
 * WHY 640: ≈ 66 Arabic characters at the 14px body rung — past that the eye
 * loses the line on a return sweep. It is a MAXIMUM, never a fixed width:
 * on a 360–430dp phone the cap never engages and every layout is
 * pixel-identical to the phone build.
 *
 * WIDTH CLASSES follow the platform vocabulary (Material 3 window size
 * classes / Android adaptive apps; the same three buckets Apple documents
 * for compact/regular width):
 *   · compact  < 600  — phones, portrait split-screen halves
 *   · medium   600–839 — small tablets, foldables unfolded, landscape phones
 *   · expanded ≥ 840  — tablets in landscape, large foldables, iPad
 * `layoutClassFor` is pure so the thresholds are unit-tested without a
 * window, and `useLayoutClass` is the only reader of `useWindowDimensions`.
 */
import { useWindowDimensions, type ViewStyle } from "react-native";

/** The longest comfortable Arabic measure — see the docblock. */
export const CONTENT_MAX_WIDTH = 640;

/** Medium class starts here (Android `WindowWidthSizeClass.MEDIUM`). */
export const MEDIUM_MIN_WIDTH = 600;

/** Expanded class starts here (Android `WindowWidthSizeClass.EXPANDED`). */
export const EXPANDED_MIN_WIDTH = 840;

export type LayoutClass = "compact" | "medium" | "expanded";

/**
 * The width class for a window width (pure — the unit-tested core).
 * Non-finite or sub-1 widths fall back to `compact`: a first frame that has
 * not measured yet must never be treated as a tablet.
 */
export function layoutClassFor(width: number): LayoutClass {
  if (!Number.isFinite(width) || width < MEDIUM_MIN_WIDTH) return "compact";
  if (width < EXPANDED_MIN_WIDTH) return "medium";
  return "expanded";
}

/** The live window width class. One hook, one reader of the dimensions. */
export function useLayoutClass(): LayoutClass {
  const { width } = useWindowDimensions();
  return layoutClassFor(width);
}

/** True on any screen wider than the reading column (medium or expanded). */
export function useHasReadingColumn(): boolean {
  const { width } = useWindowDimensions();
  return Number.isFinite(width) && width > CONTENT_MAX_WIDTH;
}

/**
 * The shared column style: capped, centred, never narrower than the screen.
 * Spread it onto a scroll content container (`contentContainerStyle`) or a
 * body `View`. Inert below the cap, so phones are unaffected.
 */
export const contentColumn: ViewStyle = {
  maxWidth: CONTENT_MAX_WIDTH,
  alignSelf: "center",
  width: "100%",
};
