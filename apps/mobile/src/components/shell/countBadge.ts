import type { ViewStyle } from "react-native";

/**
 * Where an unread count sits on a shell icon (top bar, tab bar, side rail):
 * over the trailing top corner only, growing up and away from the glyph, so
 * a wider or taller badge never covers more of the icon.
 */
export function countBadgeSeat(iconSize: number): ViewStyle {
  return {
    position: "absolute",
    start: iconSize - 6,
    bottom: iconSize - 8,
    minWidth: 18,
    minHeight: 18,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  };
}

/** The count is a marker, also spoken in the label: capped like tab labels. */
export const countBadgeText = { maxFontSizeMultiplier: 1.25, lineHeight: 18 } as const;
