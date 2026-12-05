/**
 * A10-04 (002-app-world-class) — SwipeActions: swipe-to-action rows,
 * RTL-mirrored, built on the raw RNGH gesture graph (Gesture.Pan +
 * GestureDetector — both exported from the package root; the v3 barrel's
 * ReanimatedSwipeable is NOT, and a lib/module deep import would be
 * fragile). The honesty laws the inbox screens already carry:
 *
 *   · ONLY REAL ACTIONS — a swipe never invents an endpoint. No delete
 *     API exists for notifications or messages (the backend schema has
 *     read/read-all only), so the kit ships read-style actions; the
 *     "danger" tone stays RESERVED until a real delete endpoint exists
 *     (with its honest undo) — the law test keeps it that way.
 *   · LAZY NATIVE GRAPH — RNGH v3 schedules an import-time native task
 *     that is fatal under the jest render net when it lands in a
 *     screen's module graph (the R334 forensics; the same reason
 *     ui/sheet.tsx lazily requires @gorhom/bottom-sheet). The require
 *     runs on the FIRST swipeable row render; under jest the global
 *     RNGH mock answers with inert pass-throughs, so the nets render the
 *     seats and pin the labels without the native engine.
 *   · RTL — the action seat is the READING-END edge: swiping the row
 *     toward the end edge reveals it (right seat in LTR, left seat in
 *     RTL). I18nManager decides once (direction never changes without a
 *     reload — lib/rtl.ts).
 *   · A11Y — a swipe is invisible to screen readers: the seat cells are
 *     REAL Pressables mounted BEHIND the row (always in the tree, not
 *     conjured by the gesture), so TalkBack reaches them by traversal,
 *     and every wired row keeps its long-press twin (pinned per screen).
 *   · REDUCED MOTION — the reveal is the finger (a drag, not an
 *     autonomous animation); only the snap/settle rides a spring, which
 *     the snappy config keeps short and non-loose in both directions.
 */
import { type ReactNode } from "react";
import { I18nManager, Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { usePalette } from "@/design/theme";
import { radius, sp, touchFloor } from "@/design/tokens";
import { springs } from "@/motion/presets";
import { T } from "./text";

/** RNGH's gesture graph, loaded on the first swipeable row render. */
function gestures(): typeof import("react-native-gesture-handler") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load keeps the RNGH native task out of every screen's module graph (the render-net law; see the docblock)
  return require("react-native-gesture-handler");
}

export interface SwipeActionDef {
  /** Stable key (React key + the seat's testID). */
  key: string;
  /** Arabic label — the seat's text and its a11y label. */
  label: string;
  /** accent (read-style actions). "danger" is reserved — see the docblock. */
  tone?: "accent";
  /** Disabled while the action's mutation is in flight. */
  disabled?: boolean;
  onAction: () => void;
}

export interface SwipeActionsProps {
  /** The row body the screen already renders. */
  children: ReactNode;
  /** Actions revealed by swiping toward the READING-END edge (≤ 2). */
  actions: SwipeActionDef[];
  /** TestID seat for the wrapper (rig + render nets). */
  testID?: string;
}

/** One thumb-wide seat per action (≥ the 48dp touch floor). */
const CELL = touchFloor + sp[12];
/** Horizontal claim window — vertical scroll wins below it. */
const CLAIM = 12;
/** Drag fraction that settles the seat open. */
const OPEN_AT = 0.5;
/** Fling velocity (px/s) that settles the seat open regardless of travel. */
const FLING = 500;

export function SwipeActions({ children, actions, testID }: SwipeActionsProps) {
  const p = usePalette();
  const rtl = I18nManager.isRTL;
  const { Gesture, GestureDetector } = gestures();
  const tx = useSharedValue(0);

  /* Physical mapping: LTR reveals a RIGHT seat (drag left, tx < 0); RTL
   * mirrors it — a LEFT seat revealed by dragging right (tx > 0). The
   * shared value keeps the PHYSICAL sign of the drag. */
  const openTarget = rtl ? CELL : -CELL;
  const pan = Gesture.Pan()
    .activeOffsetX([-CLAIM, CLAIM])
    .onUpdate((e) => {
      "worklet";
      tx.value = rtl ? Math.max(0, e.translationX) : Math.min(0, e.translationX);
    })
    .onEnd((e) => {
      "worklet";
      const travel = rtl ? e.translationX : -e.translationX;
      const fling = rtl ? e.velocityX > FLING : e.velocityX < -FLING;
      const target = travel > CELL * OPEN_AT || fling ? openTarget : 0;
      tx.value = withSpring(target, springs.snappy);
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
  }));

  const close = () => {
    tx.value = withSpring(0, springs.snappy);
  };

  /* The seat — mounted ALWAYS (behind the row), on the reading-end edge.
   * TalkBack traverses it like any button; the swipe is the shortcut. */
  const seat = (
    <View
      pointerEvents="box-none"
      style={[
        StyleSheet.absoluteFill,
        {
          flexDirection: rtl ? "row-reverse" : "row",
          justifyContent: "flex-end",
          alignItems: "stretch",
        },
      ]}
    >
      {actions.map((a) => (
        <Pressable
          key={a.key}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          accessibilityState={{ disabled: !!a.disabled }}
          testID={`swipe-${a.key}`}
          disabled={a.disabled}
          onPress={() => {
            close();
            a.onAction();
          }}
          style={({ pressed }) => ({
            width: CELL,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: sp[6],
            borderRadius: radius.md,
            marginVertical: sp[4],
            backgroundColor: pressed ? p.accentHover : p.accent,
          })}
        >
          <T variant="xs" weight="bold" color="onAccent" numberOfLines={2} align="center">
            {a.label}
          </T>
        </Pressable>
      ))}
    </View>
  );

  return (
    <View testID={testID} style={{ overflow: "hidden" }}>
      {seat}
      <GestureDetector gesture={pan}>
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}
