import { type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { durations, easings, pressFeedback, springs, useReduceMotion } from "@/motion";

/**
 * THE TACTILE BUTTON — the world contract's press recipe, native.
 *
 * Structure: a plain Pressable frame + an inner Animated.View carrying the
 * resting DROP shadow and the 2dp press TRAVEL; the pill itself paints the
 * contract's inset bottom EDGE as a 3dp bottom border plus the 1px RING.
 * Press-in settles in 90ms on the world ease-out; release rides the world
 * spring (the ONE sanctioned overshoot). Loading never double-submits;
 * 48dp touch floor (the small variant's 36dp resting height is clamped up);
 * reduced-motion collapses the travel to zero (worldMotionReduced).
 */
function usePressSpring(disabled: boolean) {
  const reduced = useReduceMotion();
  const pressed = useSharedValue(0);
  const animates = !disabled && !reduced;
  const animatedStyle = useAnimatedStyle(() => {
    const t = pressed.value;
    return {
      transform: [{ translateY: pressFeedback.travel * t }],
      opacity: 1 + (pressFeedback.opacity - 1) * t,
    };
  });
  const onPressIn = () => {
    if (animates) pressed.value = withTiming(1, { duration: durations.press, easing: easings.outCubic });
  };
  const onPressOut = () => {
    if (animates) pressed.value = withSpring(0, springs.snappy);
  };
  return { animatedStyle, onPressIn, onPressOut };
}
import { haptics } from "@/haptics";
import { useTheme } from "@/design/theme";
import { radius, sp, touchFloor } from "@/design/tokens";
import { WORLD_EDGE, worldPress } from "@/brand/world";
import { T } from "./text";

import { InlineBusy, useStableFlag } from "./boot";
export type ButtonKind = "primary" | "accent" | "ghost" | "danger" | "plain";

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** World contract: haptics on commits only — and NONE on exam/assignment
   *  surfaces, which pass `haptic={false}` for a silent, focused run. */
  haptic?: boolean;
}

/**
 * The pill register (world contract): every button is a full-radius pill.
 * primary = the INK slab (white label) — the primary action · accent = the
 * AMBER signal pill (ink label) — one per screen · danger = the red family
 * · ghost/plain = the QUIET white/transparent secondary. The resting face
 * carries the 3dp bottom edge + drop shadow; the press travels 2dp down.
 */
export function Button({
  label,
  onPress,
  kind = "primary",
  loading = false,
  disabled = false,
  small = false,
  icon,
  style,
  accessibilityLabel,
  haptic = true,
}: ButtonProps) {
  const { name, palette: p, tones } = useTheme();
  const busy = loading || disabled;
  // A busy flash shorter than 300ms reads as a glitch — hold it.
  const showBusy = useStableFlag(loading, 300);
  /* Dynamic Type: the pill is a MINIMUM height, never a fixed one — the
   * label may grow with the OS font scale and the pill grows with it. */
  const height = small ? 36 : 48;
  /* The tactile register: primary = ink · accent = amber · danger = red ·
   * ghost/plain = the quiet button. Pressed fills deepen one family rung
   * (AA-checked pairs; the edge + travel do the tactile talking). */
  const bg =
    kind === "primary" ? p.primary : kind === "accent" ? p.accent : kind === "danger" ? p.danger : "transparent";
  const fg =
    kind === "primary" ? p.primaryFg : kind === "accent" ? p.accentFg : kind === "danger" ? p.dangerFg : p.text;
  const pressedBg =
    kind === "danger"
      ? name === "light"
        ? tones.rose.deep
        : p.danger
      : kind === "accent"
        ? p.accentHover
        : kind === "primary"
          ? p.primary
          : p.surfaceHover;
  /* The ink slab keeps its white label when pressed; the amber pill's
   * pressed deep-amber fill takes the ink label (5.19:1); danger keeps its
   * theme-flip label. */
  const pressedFg = kind === "accent" ? p.accentHoverFg : fg;
  /* The press recipe (worldPress): the resting drop + the inset bottom
   * edge + the 1px ring, per kind and theme. */
  const recipe =
    kind === "primary"
      ? worldPress[name].primary
      : kind === "accent"
        ? worldPress[name].accent
        : worldPress[name].quiet;
  const border = kind === "ghost" || kind === "plain" ? p.rule : recipe.ring;
  const spring = usePressSpring(busy);
  /* Structure: Pressable frame → Animated.View (drop shadow + travel) →
   * the pill (bg + edge + ring + content). A reanimated component cannot
   * take a function style — RNW drops the whole array — so the frame keeps
   * the `pressed` render-prop for the colour/edge swap while the transform
   * lives on the inner view. */
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPressIn={spring.onPressIn}
      onPressOut={spring.onPressOut}
      onPress={() => {
        if (busy) return;
        // Through the gated, throttled module (kill-switch + spam guard).
        // Haptic grammar: a destructive (danger) commit is heavy, every
        // other committed action is light. Exam/assignment surfaces opt
        // out entirely (haptic={false}) — a silent, focused run.
        if (haptic) haptics.impact(kind === "danger" ? "heavy" : "light");
        onPress?.();
      }}
      style={style}
    >
      {({ pressed }: { pressed: boolean }) => {
        const drop = pressed || busy ? recipe.dropDown : recipe.drop;
        return (
          <Animated.View style={[styles.shadowHost, drop, spring.animatedStyle]}>
            <View
              style={[
                styles.base,
                {
                  // never below the 48 dp floor — the small variant's 36px
                  // resting size is a look, not a licence to shrink the target.
                  minHeight: Math.max(height, touchFloor),
                  paddingVertical: sp[8],
                  backgroundColor:
                    kind === "ghost" || kind === "plain"
                      ? pressed
                        ? p.surfaceHover
                        : kind === "plain"
                          ? "transparent"
                          : p.surface
                      : pressed
                        ? pressedBg
                        : bg,
                  borderRadius: radius.full,
                  borderCurve: "continuous",
                  borderWidth: 1,
                  borderBottomWidth: WORLD_EDGE,
                  borderColor: border,
                  borderBottomColor: recipe.edge,
                  opacity: disabled && !loading ? 0.45 : 1,
                },
              ]}
            >
              {showBusy ? (
                <InlineBusy size={12} color={kind === "ghost" || kind === "plain" ? p.text : pressed ? pressedFg : fg} />
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                  {icon}
                  <T
                    variant={small ? "sm" : "body"}
                    weight="bold"
                    style={{ color: pressed ? pressedFg : fg }}
                  >
                    {label}
                  </T>
                </View>
              )}
            </View>
          </Animated.View>
        );
      }}
    </Pressable>
  );
}

/** Square icon-only pressable (48px floor). Icons carry their own colour. */
export function IconButton({
  children,
  onPress,
  label,
  accessibilityLabel,
  style,
  disabled,
}: {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={() => {
        // Through the gated, throttled module (kill-switch + spam guard).
        haptics.impact("light");
        onPress?.();
      }}
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: touchFloor,
          height: touchFloor,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.55 : 1,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadowHost: {
    borderRadius: radius.full,
  },
  base: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: sp[16],
    minHeight: touchFloor,
  },
});
