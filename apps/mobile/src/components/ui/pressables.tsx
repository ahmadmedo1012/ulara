import { useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { durations, easings, pressFeedback, springs, useReduceMotion } from "@/motion";

/** Keep the existing native press travel and reduced-motion behavior. */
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
import { sp, terminalNativeRadius, touchFloor } from "@/design/tokens";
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

/** Terminal button: a flat face, sharp control radius and stable contrast. */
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
  const { palette: p, tones } = useTheme();
  const [focused, setFocused] = useState(false);
  const busy = loading || disabled;
  // A busy flash shorter than 300ms reads as a glitch; preserve its stable flag.
  const showBusy = useStableFlag(loading, 300);
  const height = small ? 36 : 48;
  const quiet = kind === "ghost" || kind === "plain";
  const accent = kind === "primary" || kind === "accent";
  const bg = kind === "primary" ? p.primary : kind === "accent" ? p.accent : kind === "danger" ? p.danger : p.surface;
  const fg = kind === "primary" ? p.primaryFg : kind === "accent" ? p.accentFg : kind === "danger" ? p.dangerFg : p.text;
  const pressedBg = accent ? p.accentHover : kind === "danger" ? tones.rose.deep : p.surfaceHover;
  const pressedFg = accent ? p.accentHoverFg : fg;
  const border = focused ? p.accentInk : quiet ? p.border : "transparent";
  const spring = usePressSpring(busy);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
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
      {({ pressed }: { pressed: boolean }) => (
        <Animated.View style={spring.animatedStyle}>
          <View
            style={[
              styles.base,
              {
                // never below the 48 dp floor — the small variant's 36px
                // resting size is a look, not a licence to shrink the target.
                minHeight: Math.max(height, touchFloor),
                paddingVertical: sp[8],
                // small actions share grid rows at 320: give the label the room
                paddingHorizontal: small ? sp[8] : sp[16],
                backgroundColor: pressed ? pressedBg : kind === "plain" ? "transparent" : bg,
                borderRadius: terminalNativeRadius.control,
                borderCurve: "continuous",
                borderWidth: 1,
                borderColor: border,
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
      )}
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
  base: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: sp[16],
    minHeight: touchFloor,
  },
});
