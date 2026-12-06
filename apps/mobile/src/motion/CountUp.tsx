/**
 * R334 2-a — CountUp: the animated number (KPI counters, XP, scores).
 *
 * ONE render path (r372): the shared progress drives a derived string,
 * mirrored into React state via useAnimatedReaction + runOnJS, rendered
 * as a plain Text.
 *
 * WHY NOT the UI-thread TextInput trick (the R334 native branch):
 * it renders BLANK on Fabric device builds — the animated `text` prop
 * never lands on the uncontrolled TextInput (RN 0.88 New Architecture),
 * so every CountUp seat drew an empty cell while plain-Text numbers on
 * the same screens rendered fine. Device evidence r372 item 07: the
 * OWNER dashboard's four MetricTiles (students/teachers/courses/
 * enrollments — API returning 32/5/9/217, mapping correct, `null`
 * seats correctly showing «—») all blank; the TEACHER hero count blank
 * beside its working ring "84%" and StatLine "1".
 *
 * Cost honesty: the mirror commits one JS state update per animation
 * frame per mounted cell — KPI cells are few and short-lived, and the
 * previous "zero JS frames" property was already illusory on web (the
 * web branch used the same reaction + runOnJS since R334).
 *
 * Reduced motion → instant: a plain Text at the final value, no hooks
 * churn, no animation.
 *
 * R336 G — THE POST-LOGIN FREEZE FIX (worklet discipline) — STILL LAW:
 * the face is DATA (`numerals` + `suffix` captured primitives) and ONE
 * module-scope 'worklet' function does the shaping. A formatter PROP
 * would be a synchronous REMOTE call from the UI runtime — forbidden
 * (it tore the ReactHost down on every role's first dashboard render;
 * runOnJS from useAnimatedReaction is the sanctioned ASYNC channel).
 */
import { useEffect, useState } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { usePalette } from "@/design/theme";
import { durations, easings } from "./presets";

/** The numeral faces CountUp can render. */
export type CountUpNumerals = "latin" | "arabic-indic";

/** Arabic-Indic digit table — data (safe to capture in the worklet). */
const ARABIC_INDIC = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/**
 * The ONE face-shaper — a WORKLET (module scope, 'worklet' directive) so
 * useDerivedValue can call it ON THE UI RUNTIME. Pure digit mapping +
 * suffix concat — exactly what lib/format's Intl-free transform does on
 * the JS side (Hermes Intl is engine-dependent — the R326 rule), with no
 * captured-function calls anywhere.
 */
const formatFace = (n: number, numerals: CountUpNumerals, suffix: string): string => {
  "worklet";
  const digits = String(Math.round(n));
  if (numerals !== "arabic-indic") return digits + suffix;
  let out = "";
  for (let i = 0; i < digits.length; i += 1) {
    const d = digits.charCodeAt(i) - 48;
    out += d >= 0 && d <= 9 ? ARABIC_INDIC[d] : digits[i];
  }
  return out + suffix;
};

export interface CountUpProps {
  /** the number to count to (changes re-animate from the current value). */
  value: number;
  /** animation duration in ms (default 650 — durations.countUp). */
  duration?: number;
  /** the numeral face: 'latin' (default) or 'arabic-indic' — data, not a
   *  function (R336 G: captured functions are remote calls on the UI
   *  runtime — see the header). */
  numerals?: CountUpNumerals;
  /** appended after the shaped number (e.g. '%' — the rates face). */
  suffix?: string;
  style?: StyleProp<TextStyle>;
  /** announced to screen readers — defaults to the FINAL formatted value,
   *  so a11y users never sit through the count. */
  accessibilityLabel?: string;
  testID?: string;
}

export function CountUp({
  value,
  duration = durations.countUp,
  numerals = "latin",
  suffix = "",
  style,
  accessibilityLabel,
  testID,
}: CountUpProps) {
  const reduced = useReduceMotion();
  const p = usePalette();
  const progress = useSharedValue(0);

  // r397 dark-cell fix: the house ink is the generated text seat
  // (#121212 light · #F3F1E9 dark); an explicit style.color always wins. Without this every
  // CountUp seat rendered RN's default black — invisible on dark cards
  // (emulator-5554: student stats band black-on-navy in dark mode).
  const inkStyle = [{ color: p.text }, style] as const;

  useEffect(() => {
    if (reduced) {
      progress.value = value; // instant set
    } else {
      progress.value = withTiming(value, { duration, easing: easings.ds });
    }
  }, [value, duration, reduced, progress]);

  const text = useDerivedValue(() => formatFace(progress.value, numerals, suffix));

  // the face mirror — ONE path for native (Fabric) + web. The reaction
  // fires with the derived string each frame the value changes shape;
  // runOnJS is the sanctioned async remote channel (R336 G discipline).
  const [face, setFace] = useState(() => formatFace(0, numerals, suffix));
  useAnimatedReaction(
    () => text.value,
    (next, prev) => {
      if (next != null && next !== prev) {
        runOnJS(setFace)(next);
      }
    },
  );

  /** JS-side shaping (labels + reduced motion) — the same digits math as
   *  the worklet, for the non-animated seats. */
  const shape = (n: number): string => {
    const digits = String(Math.round(n));
    if (numerals !== "arabic-indic") return digits + suffix;
    let out = "";
    for (let i = 0; i < digits.length; i += 1) {
      const d = digits.charCodeAt(i) - 48;
      out += d >= 0 && d <= 9 ? ARABIC_INDIC[d] : digits[i];
    }
    return out + suffix;
  };
  const label = accessibilityLabel ?? shape(value);

  if (reduced) {
    // reduced motion → the final value, immediately
    return (
      <Text testID={testID} accessibilityLabel={label} style={inkStyle}>
        {shape(value)}
      </Text>
    );
  }

  return (
    <Text testID={testID} accessibilityLabel={label} style={inkStyle}>
      {face}
    </Text>
  );
}
