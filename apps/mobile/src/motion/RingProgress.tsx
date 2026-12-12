/**
 * R334 2-a — RingProgress: the circular progress ring.
 *
 * react-native-svg Circle + reanimated useAnimatedProps: the arc is driven
 * by `strokeDashoffset` on the UI thread (an svg PAINT property set through
 * native props — no layout pass ever runs; the transform/opacity rule
 * targets Yoga layout, and the only Yoga-affecting motion here — the
 * indeterminate spin — is a plain rotate transform).
 *
 *   · determinate — `progress` (0..1) fills the ring; changes re-animate
 *     from the current position with the ds curve;
 *   · indeterminate — a fixed 25% arc rotating once per `durations.spin`
 *     (linear, forever) — the busy ring for unknown-duration loads.
 *
 * Reduced motion: determinate jumps to the value instantly; indeterminate
 * freezes to an honest static arc. Web: react-native-svg + reanimated both
 * run their web builds — same component, no platform fork.
 */
import { useEffect, useId, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { useTheme } from "@/design/theme";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { clamp, durations, easings } from "./presets";

/** Module scope — the animated component type stays stable across renders. */
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Share of the circumference the indeterminate arc covers. */
const INDETERMINATE_ARC = 0.25;

export interface RingProgressProps {
  /** target fill, 0..1 — clamped (ignored in indeterminate mode). */
  progress: number;
  /** outer diameter in px (default 48). */
  size?: number;
  /** stroke width in px (default 4 — the hairline tier). */
  thickness?: number;
  /** arc color (default the accent signal). */
  color?: string;
  /* r420 P6 — the living arc: opt-in gradient stroke. When set, the
     determinate arc strokes a `color → gradientTo` linear gradient
     (default off — every existing seat keeps its flat arc). Pure paint:
     the dash-offset animation is untouched, reduced-motion behaviour
     identical. Indeterminate mode ignores it (a spinning gradient reads
     as noise behind the rotation). */
  gradientTo?: string;
  /** full-circle track color (default the theme hairline). */
  trackColor?: string;
  /** busy mode — a fixed arc spins instead of a determinate fill. */
  indeterminate?: boolean;
  /** fill animation duration in ms (default 500 — durations.slow). */
  duration?: number;
  /** centered inside the ring (e.g. a percentage label). */
  children?: ReactNode;
  /* r382 — percentage-label breathing room. Opt-in (default off): insets
     the centered label container toward the inscribed circle (0.14 × size per
     side) so an `adjustsFontSizeToFit` label shrinks to fit INSIDE the
     stroke instead of filling the full diameter. Text-level padding does
     NOT constrain Android's autosize measure (measured on emulator-5554
     @ font_scale 2.0: padded digits still spanned the ring), so the pad
     must live on the container. NumberOfLines stays 1 at the label seats:
     Android wraps "30%" after the digits and the second line overflows
     the fixed ring box (the % vanished from the capture). Default off
     keeps every other ring (results 120, teacher 84, courses) untouched. */
  labelInset?: boolean;
  style?: StyleProp<ViewStyle>;

  testID?: string;
  /** screen-reader name (user-facing — العربية). */
  accessibilityLabel?: string;
}

/**
 * r383 — big-text growth for label-inset rings (pure, unit-tested). A
 * label-inset ring's whole job is keeping its percentage READABLE, so the
 * seat itself grows with the OS text scale (capped at 2x, the largest OS
 * setting): the system doubles the glyphs, the ring doubles to receive
 * them. Shrinking the text harder to keep a small seat would silently
 * defeat the user's accessibility setting (r382 review: autofit traded the
 * overlap for unreadably small digits — «الحل ليس التصغير أبدًا»). Rings
 * without `labelInset` keep their seat: nothing inside them needs room. At
 * fontScale 1 every geometry value is byte-identical to the pre-r383
 * layout.
 */
export function labelInsetGrowth(fontScale: number): number {
  if (!Number.isFinite(fontScale) || fontScale <= 1) return 1;
  return Math.min(fontScale, 2);
}

export function RingProgress({
  progress,
  size = 48,
  thickness = 4,
  color,
  gradientTo,
  trackColor,
  indeterminate = false,
  duration = durations.slow,
  children,
  labelInset = false,
  style,
  testID,
  accessibilityLabel,
}: RingProgressProps) {
  const reduced = useReduceMotion();
  const { palette } = useTheme();
  const { fontScale } = useWindowDimensions();

  // r383 — the effective seat: grown only for label-inset rings (above).
  const seatScale = labelInset ? labelInsetGrowth(fontScale) : 1;
  const seat = Math.round(size * seatScale);
  const stroke = thickness * seatScale;

  const radius = Math.max((seat - stroke) / 2, 0);
  const circumference = 2 * Math.PI * radius;
  const arcColor = color ?? palette.accent;
  // r420: per-instance gradient id (useId colons stripped — url(#…) refs
  // must be plain identifiers for every svg host).
  const gradientId = `ring-grad-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
  const useGradient = !indeterminate && gradientTo != null;
  const railColor = trackColor ?? palette.border;
  const hasProgress = !indeterminate && Number.isFinite(progress);
  const target = hasProgress ? clamp(progress, 0, 1) : 0;

  /* determinate fill — 0..1 on the UI thread */
  const fill = useSharedValue(0);
  useEffect(() => {
    if (indeterminate) return;
    if (reduced) {
      fill.value = target; // instant — no timing
    } else {
      fill.value = withTiming(target, { duration, easing: easings.ds });
    }
  }, [target, duration, reduced, indeterminate, fill]);

  const circleProps = {
    cx: seat / 2,
    cy: seat / 2,
    r: radius,
    strokeWidth: stroke,
    fill: "none",
  };

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - fill.value),
  }));

  /* indeterminate spin — rotate transform only, linear, forever */
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!indeterminate || reduced) return;
    spin.value = 0;
    spin.value = withRepeat(
      withTiming(1, { duration: durations.spin, easing: easings.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(spin);
  }, [indeterminate, reduced, spin]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  // the arc drawn in indeterminate mode (static geometry, the spin moves it)
  const indeterminateOffset = circumference * (1 - INDETERMINATE_ARC);

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? (indeterminate ? "جارٍ التحميل…" : hasProgress ? "التقدّم" : "قيمة التقدّم غير متاحة")}
      aria-valuemin={hasProgress ? 0 : undefined}
      aria-valuemax={hasProgress ? 100 : undefined}
      aria-valuenow={hasProgress ? Math.round(target * 100) : undefined}
      style={[{ width: seat, height: seat }, style]}
    >
      <Animated.View style={[styles.fill, indeterminate && !reduced ? spinStyle : null]}>
        <Svg width={seat} height={seat} viewBox={`0 0 ${seat} ${seat}`}>
          {useGradient ? (
            <Defs>
              <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={arcColor} />
                <Stop offset="100%" stopColor={gradientTo} />
              </LinearGradient>
            </Defs>
          ) : null}
          <Circle
            {...circleProps}
            stroke={railColor}
            // start the arc at 12 o'clock (svg circles start at 3)
            transform={`rotate(-90 ${seat / 2} ${seat / 2})`}
          />
          {indeterminate ? (
            <Circle
              {...circleProps}
              stroke={arcColor}
              strokeDasharray={`${circumference}`}
              strokeDashoffset={indeterminateOffset}
              transform={`rotate(-90 ${seat / 2} ${seat / 2})`}
            />
          ) : (
            <AnimatedCircle
              {...circleProps}
              stroke={useGradient ? `url(#${gradientId})` : arcColor}
              strokeDasharray={`${circumference}`}
              animatedProps={animatedProps}
              transform={`rotate(-90 ${seat / 2} ${seat / 2})`}
            />
          )}
        </Svg>
      </Animated.View>
      {children != null ? (
        /* r382 labelInset: proportional inset (inscribed circle of the
           ring) so autosize labels fit inside the stroke. 0.14 × size per
           side: for a 44 ring → 32dp box, for 64 → 46dp. 0.18 (first
           attempt) contained but shrank the labels to micro size; 0.10
           kisses. Disabled by default — other rings untouched. */
        <View
          style={[
            styles.center,
            labelInset
              ? { paddingHorizontal: Math.round(seat * 0.14), paddingVertical: Math.round(seat * 0.14) }
              : null,
          ]}
          pointerEvents="none"
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  center: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
