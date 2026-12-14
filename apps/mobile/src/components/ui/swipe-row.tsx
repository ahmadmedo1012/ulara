/**
 * SwipeRow — the one swipe-action surface kit (r424-b).
 *
 * An unread row reveals ONE real action («وضع كمقروء» on the notifications
 * inbox — the same mutation the long-press already fires) behind a
 * horizontal pan:
 *   · rubber band — dragging past the open width (or back past closed)
 *     resists at 0.35× instead of hard-stopping (clampSwipe);
 *   · haptic detent — crossing the open threshold ticks `selection` once
 *     per crossing, like a notch you feel mid-drag (detentAt);
 *   · velocity snap — release projects the fling (x + v·0.16s): a fast
 *     flick from a short pull still lands open and fires (shouldOpen);
 *   · settle — the snappy LIFE spring carries the row home or open
 *     (reduced-motion honoured via springConfig's ReduceMotion.System).
 *
 * Gesture: RNGH v3 Pan — horizontal activation, vertical failure, so the
 * FlashList scroller keeps every vertical drag. Physical direction: the
 * app is forced RTL, so the reveal panel sits at the reading-start
 * (physical right) edge and the row slides toward the physical left
 * (negative x); the worklet converts to the helpers' RTL-logical axis
 * (negative = opening) at the gesture boundary, so LTR mirrors cleanly.
 * No new dependency — RNGH + Reanimated are already in the graph; under
 * jest the setup stub renders GestureDetector as a passthrough (the pure
 * helpers below carry the contract tests).
 *
 * Accessibility: the panel's button is hidden from the tree until the
 * row settles open (no invisible focusable target), and the panel itself
 * is a ≥48dp target. `enabled={false}` renders the children bare — no
 * gesture wrapper, no panel (read rows on the inbox).
 */
import { useCallback, useRef, useState, type ReactNode } from "react";
import { I18nManager, Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { springConfig } from "@/brand/life";
import { usePalette } from "@/design/theme";
import { sp, touchFloor } from "@/design/tokens";
import { haptics } from "@/haptics";
import { T } from "./text";

/** Default reveal width (dp) — one verb, one icon, one short label. */
export const SWIPE_ACTION_WIDTH = 96;

/** Rubber-band factor past either end of travel. */
const RUBBER = 0.35;

/**
 * Clamp a drag translation to [−width, 0] (RTL-logical: negative opens)
 * with rubber-band easing past both ends. Pure — called per frame.
 */
export function clampSwipe(x: number, width: number): number {
  "worklet";
  const w = Math.max(0, width);
  if (x < -w) return -w + (x + w) * RUBBER;
  if (x > 0) return x * RUBBER;
  return x;
}

/** The detent: past 55% of the reveal width the row "clicks" open. */
export function detentAt(x: number, width: number): boolean {
  "worklet";
  return x <= -width * 0.55;
}

/**
 * Velocity snap: project the release point 160ms along the fling, then
 * judge against half the reveal width. A flick (fast, short pull) still
 * opens; a slow drag short of the detent springs home.
 */
export function shouldOpen(x: number, velocityX: number, width: number): boolean {
  "worklet";
  const projected = clampSwipe(x, width) + velocityX * 0.16;
  return projected < -width * 0.5;
}

export interface SwipeRowProps {
  children: ReactNode;
  /** Short Arabic verb on the revealed panel («وضع كمقروء»). */
  actionLabel: string;
  /** Icon node (already coloured for the accent panel). */
  actionIcon?: ReactNode;
  /** Fires once when the swipe lands open (or the panel is tapped). */
  onAction: () => void;
  /** Panel width in dp (default SWIPE_ACTION_WIDTH). */
  actionWidth?: number;
  /** false → bare children, no gesture, no panel. Default true. */
  enabled?: boolean;
  testID?: string;
}

export function SwipeRow({
  children,
  actionLabel,
  actionIcon,
  onAction,
  actionWidth = SWIPE_ACTION_WIDTH,
  enabled = true,
  testID,
}: SwipeRowProps) {
  const p = usePalette();
  const rtl = I18nManager.isRTL;
  const tx = useSharedValue(0);
  const startX = useSharedValue(0);
  const pastDetent = useSharedValue(false);
  const [open, setOpen] = useState(false);

  const actionRef = useRef(onAction);
  actionRef.current = onAction;

  const tick = useCallback(() => {
    haptics.selection();
  }, []);
  const fire = useCallback(() => {
    haptics.impact("light");
    actionRef.current();
  }, []);
  const settle = useCallback((next: boolean) => {
    setOpen(next);
  }, []);

  /* All gesture maths runs in dp: RNGH translations and Reanimated
     transforms are both in points on Android (emulator 2026-12-14: the
     row followed the finger 1:1 past a 252-unit clamp, proving dp).
     actionWidth is dp everywhere — style, clamp, detent, spring. */
  const widthPx = actionWidth;
  const panelStyle = useAnimatedStyle(() => {
    "worklet";
    return { opacity: interpolate(-Math.abs(tx.value), [-widthPx, 0], [1, 0]) };
  });
  const rowStyle = useAnimatedStyle(() => {
    "worklet";
    return { transform: [{ translateX: tx.value }] };
  });

  // Precomputed on the JS thread: springConfig is a plain function and
  // calling it inside a worklet is a Remote Function on Reanimated 4
  // (crashed on emulator 2026-12-14 — helpers carry "worklet" for the
  // same reason; plain objects capture cleanly).
  const snappy = springConfig("snappy");
  const close = useCallback(() => {
    tx.value = withSpring(0, snappy);
    setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snappy is a stable literal config
  }, [tx]);
  const pressPanel = useCallback(() => {
    fire();
    close();
  }, [close, fire]);

  if (!enabled) return <>{children}</>;

  const pan = Gesture.Pan()
    .enabled(true)
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      "worklet";
      startX.value = tx.value;
      pastDetent.value = detentAt(rtl ? tx.value : -tx.value, widthPx);
    })
    .onUpdate((e) => {
      "worklet";
      const startLogical = rtl ? startX.value : -startX.value;
      const moved = rtl ? e.translationX : -e.translationX;
      const l = clampSwipe(startLogical + moved, widthPx);
      tx.value = rtl ? l : -l;
      const d = detentAt(l, widthPx);
      if (d !== pastDetent.value) {
        pastDetent.value = d;
        runOnJS(tick)();
      }
    })
    .onEnd((e) => {
      "worklet";
      const l = rtl ? tx.value : -tx.value;
      const v = rtl ? e.velocityX : -e.velocityX;
      if (shouldOpen(l, v, widthPx)) {
        tx.value = withSpring(rtl ? -widthPx : widthPx, snappy);
        runOnJS(fire)();
        runOnJS(settle)(true);
      } else {
        tx.value = withSpring(0, snappy);
        runOnJS(settle)(false);
      }
    });

  return (
    <View style={styles.root} testID={testID}>
      {/* the revealed action — start edge (physical right in RTL).
          Logical `start: 0`, NOT the JS-flagged left/right pair: Yoga
          resolves `start` from the LAYOUT direction, so the panel sits
          at the edge the row slides away from in both worlds — flagged
          RTL and the capture-emulator mismatch alike (r424-r2 B5:
          mid-drag frame 27 showed an empty revealed strip with the
          panel stranded under the row while release still fired). */}
      <Animated.View
        testID="swipe-panel"
        style={[
          styles.panel,
          { start: 0 },
          { width: actionWidth, backgroundColor: p.accent },
          panelStyle,
        ]}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={pressPanel}
          style={({ pressed }) => [styles.panelHit, { opacity: pressed ? 0.75 : 1 }]}
        >
          {actionIcon}
          <T variant="xs" weight="bold" align="center" style={{ color: p.accentFg }}>
            {actionLabel}
          </T>
        </Pressable>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: "relative" },
  panel: {
    position: "absolute",
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  panelHit: {
    flex: 1,
    minHeight: touchFloor,
    alignItems: "center",
    justifyContent: "center",
    gap: sp[4],
    paddingHorizontal: sp[8],
  },
});
